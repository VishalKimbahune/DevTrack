const { Department } = require('../models/Department.model');
const { Team } = require('../models/Team.model');
const { Activity } = require('../models/Activity.model');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');

const SAFE_PROFILE_FIELDS = 'name email employeeId designation role employmentStatus';

async function verifyActiveUser(userId, label = 'User') {
  if (!userId) return null;
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(`${label} not found`, 404, 'USER_NOT_FOUND');
  }
  if (user.employmentStatus === 'inactive' || user.accountStatus === 'inactive') {
    throw new AppError(`${label} is inactive`, 400, 'USER_INACTIVE');
  }
  return user;
}

async function listDepartments() {
  const [departments, teamCounts, employeeCounts] = await Promise.all([
    Department.find({})
      .sort({ name: 1 })
      .populate('head', SAFE_PROFILE_FIELDS),
    Team.aggregate([{ $group: { _id: '$department', count: { $sum: 1 } } }]),
    User.aggregate([
      { $match: { department: { $ne: null } } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ]),
  ]);

  const teamMap = new Map(teamCounts.map((item) => [String(item._id), item.count]));
  const empMap = new Map(employeeCounts.map((item) => [String(item._id), item.count]));

  return departments.map((dept) => {
    const obj = dept.toJSON();
    obj.teamCount = teamMap.get(obj.id) || 0;
    obj.employeeCount = empMap.get(obj.id) || 0;
    return obj;
  });
}

async function getDepartmentById(departmentId) {
  const department = await Department.findById(departmentId).populate('head', SAFE_PROFILE_FIELDS);
  if (!department) {
    throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
  }

  const teams = await Team.find({ department: department._id })
    .sort({ name: 1 })
    .populate('lead', SAFE_PROFILE_FIELDS)
    .populate('members', SAFE_PROFILE_FIELDS);

  return {
    department,
    teams,
  };
}

async function createDepartment(actorId, payload) {
  const existing = await Department.findOne({
    name: { $regex: `^${payload.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  });
  if (existing) {
    throw new AppError('A department with this name already exists', 409, 'DUPLICATE_DEPARTMENT');
  }

  if (payload.head) {
    await verifyActiveUser(payload.head, 'Department head');
  }

  const department = await Department.create({
    name: payload.name,
    description: payload.description || '',
    head: payload.head ?? null,
    status: payload.status || 'active',
  });

  if (payload.head) {
    await User.updateOne({ _id: payload.head }, { $set: { department: department._id } });
  }

  await Activity.record({
    userId: actorId,
    entityType: 'department',
    entityId: department._id,
    action: 'DEPARTMENT_CREATED',
    description: `Created department "${department.name}"`,
    metadata: { departmentName: department.name },
  });

  return department.populate('head', SAFE_PROFILE_FIELDS);
}

async function updateDepartment(departmentId, actorId, updates) {
  const department = await Department.findById(departmentId);
  if (!department) {
    throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
  }

  if (updates.name && updates.name.toLowerCase() !== department.name.toLowerCase()) {
    const dup = await Department.findOne({
      _id: { $ne: departmentId },
      name: { $regex: `^${updates.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });
    if (dup) {
      throw new AppError('A department with this name already exists', 409, 'DUPLICATE_DEPARTMENT');
    }
  }

  if (updates.head) {
    await verifyActiveUser(updates.head, 'Department head');
  }

  for (const field of ['name', 'description', 'head', 'status']) {
    if (updates[field] !== undefined) {
      department[field] = updates[field];
    }
  }

  await department.save();

  if (updates.head) {
    await User.updateOne({ _id: updates.head }, { $set: { department: department._id } });
  }

  await Activity.record({
    userId: actorId,
    entityType: 'department',
    entityId: department._id,
    action: 'DEPARTMENT_UPDATED',
    description: `Updated department "${department.name}"`,
    metadata: { departmentName: department.name },
  });

  return department.populate('head', SAFE_PROFILE_FIELDS);
}

module.exports = {
  SAFE_PROFILE_FIELDS,
  verifyActiveUser,
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
};
