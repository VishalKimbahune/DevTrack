const crypto = require('crypto');
const User = require('../models/User.model');
const { Department } = require('../models/Department.model');
const { Team } = require('../models/Team.model');
const { Project } = require('../models/Project.model');
const { Task } = require('../models/Task.model');
const { Issue } = require('../models/Issue.model');
const { Activity } = require('../models/Activity.model');
const AppError = require('../utils/AppError');
const { hashInviteToken } = require('./auth.service');
const { createNotification } = require('./notification.service');

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function populateEmployee(userDoc) {
  return userDoc.populate([
    { path: 'department', select: 'name status' },
    { path: 'team', select: 'name department' },
    { path: 'reportingManager', select: 'name email employeeId designation' },
  ]);
}

async function validateOrganizationRefs({ department, team, reportingManager, employeeId }) {
  let resolvedDepartment = department;

  if (department) {
    const deptExists = await Department.exists({ _id: department });
    if (!deptExists) {
      throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
    }
  }

  if (team) {
    const teamDoc = await Team.findById(team);
    if (!teamDoc) {
      throw new AppError('Team not found', 404, 'TEAM_NOT_FOUND');
    }
    if (resolvedDepartment && teamDoc.department.toString() !== String(resolvedDepartment)) {
      throw new AppError(
        'Selected team does not belong to the specified department',
        400,
        'TEAM_DEPARTMENT_MISMATCH'
      );
    }
    if (!resolvedDepartment) {
      resolvedDepartment = teamDoc.department;
    }
  }

  if (reportingManager) {
    if (employeeId && String(reportingManager) === String(employeeId)) {
      throw new AppError('Employee cannot be their own reporting manager', 400, 'INVALID_MANAGER');
    }
    const managerExists = await User.exists({ _id: reportingManager });
    if (!managerExists) {
      throw new AppError('Reporting manager not found', 404, 'USER_NOT_FOUND');
    }
  }

  return { resolvedDepartment };
}

async function listEmployees({ search, department, team, status, role, page = 1, limit = 12 } = {}) {
  const filter = {};

  if (search) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: regex }, { employeeId: regex }, { email: regex }];
  }

  if (department) filter.department = department;
  if (team) filter.team = team;
  if (status) filter.employmentStatus = status;
  if (role) filter.role = role;

  const skip = (page - 1) * limit;

  const [employees, total] = await Promise.all([
    User.find(filter)
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .populate('department', 'name status')
      .populate('team', 'name')
      .populate('reportingManager', 'name email employeeId designation'),
    User.countDocuments(filter),
  ]);

  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    employees,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

async function getEmployeeProfile(employeeUserId) {
  const employee = await User.findById(employeeUserId);
  if (!employee) {
    throw new AppError('Employee not found', 404, 'USER_NOT_FOUND');
  }

  await populateEmployee(employee);

  const [projects, openTasksCount, completedTasksCount, openIssuesCount] = await Promise.all([
    Project.find({
      $or: [{ owner: employee._id }, { members: employee._id }],
    })
      .select('name status startDate dueDate')
      .sort({ updatedAt: -1 }),
    Task.countDocuments({ assignee: employee._id, status: { $ne: 'done' } }),
    Task.countDocuments({ assignee: employee._id, status: 'done' }),
    Issue.countDocuments({ assignee: employee._id, status: { $in: ['open', 'in-progress'] } }),
  ]);

  return {
    employee,
    workload: {
      assignedProjectsCount: projects.length,
      openTasksCount,
      completedTasksCount,
      openIssuesCount,
    },
    assignedProjects: projects,
  };
}

async function inviteEmployee(actorId, payload) {
  const normalizedEmail = payload.email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An employee with this email already exists', 409, 'EMAIL_ALREADY_EXISTS');
  }

  if (payload.employeeId) {
    const existingCode = await User.findOne({ employeeId: payload.employeeId.toUpperCase() });
    if (existingCode) {
      throw new AppError('An employee with this Employee ID already exists', 409, 'DUPLICATE_EMPLOYEE_ID');
    }
  }

  const { resolvedDepartment } = await validateOrganizationRefs({
    department: payload.department,
    team: payload.team,
    reportingManager: payload.reportingManager,
  });

  const rawInviteToken = crypto.randomBytes(24).toString('hex');
  const inviteTokenHash = hashInviteToken(rawInviteToken);
  const inviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

  const employee = await User.create({
    employeeId: payload.employeeId,
    name: payload.name,
    email: normalizedEmail,
    role: payload.role || 'EMPLOYEE',
    designation: payload.designation || '',
    department: resolvedDepartment || null,
    team: payload.team || null,
    reportingManager: payload.reportingManager || null,
    joiningDate: payload.joiningDate || new Date(),
    employmentStatus: 'active',
    skills: payload.skills || [],
    phoneNumber: payload.phoneNumber || '',
    profileImageUrl: payload.profileImageUrl || '',
    accountStatus: 'invited',
    inviteTokenHash,
    inviteExpiresAt,
  });

  if (payload.team) {
    await Team.updateOne(
      { _id: payload.team },
      { $addToSet: { members: employee._id } }
    );
  }

  await Activity.record({
    userId: actorId,
    entityType: 'employee',
    entityId: employee._id,
    action: 'EMPLOYEE_INVITED',
    description: `Invited employee "${employee.name}" (${employee.employeeId})`,
    metadata: { employeeId: employee.employeeId, role: employee.role },
  });

  await createNotification({
    recipientId: employee._id,
    actorId,
    type: 'employee_invited',
    title: 'Welcome to DevTrack',
    message: 'Your employee account has been created. Activate your account to get started.',
    resourceType: 'employee',
    resourceId: employee._id,
    link: `/employees/${employee._id}`,
    allowSelf: true,
  });

  await populateEmployee(employee);

  return {
    employee,
    invitation: {
      activationToken: rawInviteToken,
      expiresAt: inviteExpiresAt,
    },
  };
}

async function updateEmployee(employeeId, actor, updates) {
  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new AppError('Employee not found', 404, 'USER_NOT_FOUND');
  }

  const isManager = actor.role === 'MANAGER';
  const isSelf = actor.id === employeeId;

  if (!isManager && !isSelf) {
    throw new AppError('Insufficient permissions to update this employee', 403, 'FORBIDDEN');
  }

  if (!isManager) {
    const allowedSelfFields = ['phoneNumber', 'skills', 'profileImageUrl'];
    const forbiddenFields = Object.keys(updates).filter((f) => !allowedSelfFields.includes(f));
    if (forbiddenFields.length > 0) {
      throw new AppError(
        'Employees can only update their phone number, skills, and profile image',
        403,
        'FORBIDDEN'
      );
    }
  }

  const previousTeamId = employee.team ? employee.team.toString() : null;
  let nextDepartment = updates.department !== undefined ? updates.department : employee.department;

  if (isManager) {
    const { resolvedDepartment } = await validateOrganizationRefs({
      department: updates.department !== undefined ? updates.department : undefined,
      team: updates.team !== undefined ? updates.team : undefined,
      reportingManager: updates.reportingManager,
      employeeId,
    });
    if (updates.team && !updates.department && resolvedDepartment) {
      nextDepartment = resolvedDepartment;
    }
  }

  const editableFields = isManager
    ? [
        'name',
        'designation',
        'department',
        'team',
        'reportingManager',
        'joiningDate',
        'employmentStatus',
        'skills',
        'phoneNumber',
        'profileImageUrl',
      ]
    : ['skills', 'phoneNumber', 'profileImageUrl'];

  for (const field of editableFields) {
    if (updates[field] !== undefined) {
      employee[field] = updates[field];
    }
  }

  if (isManager && updates.team !== undefined) {
    employee.department = nextDepartment;
  }

  await employee.save();

  if (isManager && updates.team !== undefined) {
    const nextTeamId = updates.team ? String(updates.team) : null;
    if (previousTeamId && previousTeamId !== nextTeamId) {
      await Team.updateOne(
        { _id: previousTeamId },
        {
          $pull: { members: employee._id },
          ...(nextTeamId ? {} : {}),
        }
      );
      await Team.updateOne(
        { _id: previousTeamId, lead: employee._id },
        { $set: { lead: null } }
      );
    }
    if (nextTeamId) {
      await Team.updateOne({ _id: nextTeamId }, { $addToSet: { members: employee._id } });
    }
  }

  await Activity.record({
    userId: actor.id,
    entityType: 'employee',
    entityId: employee._id,
    action: 'EMPLOYEE_UPDATED',
    description: `Updated profile for "${employee.name}"`,
    metadata: { employeeId: employee.employeeId },
  });

  return populateEmployee(employee);
}

async function updateEmployeeStatus(employeeId, actorId, employmentStatus) {
  if (employeeId === actorId && employmentStatus === 'inactive') {
    throw new AppError('Managers cannot deactivate their own account', 400, 'CANNOT_DEACTIVATE_SELF');
  }

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new AppError('Employee not found', 404, 'USER_NOT_FOUND');
  }

  employee.employmentStatus = employmentStatus;
  if (employmentStatus === 'inactive') {
    employee.accountStatus = 'inactive';
  } else if (employee.accountStatus === 'inactive') {
    employee.accountStatus = 'active';
  }

  await employee.save();

  await Activity.record({
    userId: actorId,
    entityType: 'employee',
    entityId: employee._id,
    action: 'EMPLOYEE_STATUS_UPDATED',
    description: `Changed status of "${employee.name}" to ${employmentStatus}`,
    metadata: { employeeId: employee.employeeId, employmentStatus },
  });

  return populateEmployee(employee);
}

async function updateEmployeeRole(employeeId, actorId, role) {
  if (employeeId === actorId && role !== 'MANAGER') {
    const managerCount = await User.countDocuments({ role: 'MANAGER', employmentStatus: 'active' });
    if (managerCount <= 1) {
      throw new AppError('Cannot demote the last active manager', 400, 'LAST_MANAGER_REQUIRED');
    }
  }

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new AppError('Employee not found', 404, 'USER_NOT_FOUND');
  }

  employee.role = role;
  await employee.save();

  await Activity.record({
    userId: actorId,
    entityType: 'employee',
    entityId: employee._id,
    action: 'EMPLOYEE_ROLE_UPDATED',
    description: `Changed role of "${employee.name}" to ${role}`,
    metadata: { employeeId: employee.employeeId, role },
  });

  return populateEmployee(employee);
}

module.exports = {
  listEmployees,
  getEmployeeProfile,
  inviteEmployee,
  updateEmployee,
  updateEmployeeStatus,
  updateEmployeeRole,
};
