const { Project } = require('../models/Project.model');
const { Task } = require('../models/Task.model');
const { Issue } = require('../models/Issue.model');
const { IssueComment } = require('../models/IssueComment.model');
const { Activity } = require('../models/Activity.model');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');

const SAFE_USER_FIELDS = 'name email role';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getIdString(entityOrId) {
  if (!entityOrId) return '';
  if (typeof entityOrId === 'string') return entityOrId;
  if (entityOrId._id) return entityOrId._id.toString();
  if (entityOrId.id) return entityOrId.id.toString();
  return entityOrId.toString();
}

function ensureProjectOwner(project, userId) {
  if (getIdString(project.owner) !== userId) {
    throw new AppError('Only the project owner can perform this action', 403, 'FORBIDDEN');
  }
}

function ensureProjectAccess(project, userId) {
  const isOwner = getIdString(project.owner) === userId;
  const isMember = Array.isArray(project.members)
    ? project.members.some((member) => getIdString(member) === userId)
    : false;

  if (!isOwner && !isMember) {
    throw new AppError('You do not have access to this project', 403, 'FORBIDDEN');
  }
}

async function getAuthorizedProject(projectId, userId) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  ensureProjectAccess(project, userId);
  return project;
}

async function ensureValidProjectAssignee(project, assigneeId) {
  if (!assigneeId) {
    return null;
  }

  const userExists = await User.exists({ _id: assigneeId });
  if (!userExists) {
    throw new AppError('Assigned user not found', 404, 'USER_NOT_FOUND');
  }

  const isOwner = getIdString(project.owner) === assigneeId;
  const isMember = Array.isArray(project.members)
    ? project.members.some((memberId) => getIdString(memberId) === assigneeId)
    : false;

  if (!isOwner && !isMember) {
    throw new AppError('Assignee must be a member of the project', 400, 'INVALID_ASSIGNEE');
  }

  return assigneeId;
}

async function populateProject(project) {
  return project.populate([
    { path: 'owner', select: SAFE_USER_FIELDS },
    { path: 'members', select: SAFE_USER_FIELDS },
  ]);
}

async function createProject(userId, payload) {
  const project = await Project.create({
    name: payload.name,
    description: payload.description || '',
    status: payload.status || 'planning',
    startDate: payload.startDate ?? null,
    dueDate: payload.dueDate ?? null,
    owner: userId,
    members: [],
  });

  await Activity.record({
    userId,
    projectId: project._id,
    entityType: 'project',
    entityId: project._id,
    action: 'PROJECT_CREATED',
    description: `Created project "${project.name}"`,
  });

  return populateProject(project);
}

async function listProjects(userId, { search, status, page = 1, limit = 10 }) {
  const filter = {
    $or: [{ owner: userId }, { members: userId }],
  };

  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: 'i' };
  }

  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('owner', SAFE_USER_FIELDS)
      .populate('members', SAFE_USER_FIELDS),
    Project.countDocuments(filter),
  ]);

  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    projects,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

async function getProjectById(projectId, userId) {
  const project = await Project.findById(projectId)
    .populate('owner', SAFE_USER_FIELDS)
    .populate('members', SAFE_USER_FIELDS);

  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  ensureProjectAccess(project, userId);
  return project;
}

async function updateProject(projectId, userId, updates) {
  const project = await Project.findById(projectId);

  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  ensureProjectOwner(project, userId);

  const nextStartDate = updates.startDate !== undefined ? updates.startDate : project.startDate;
  const nextDueDate = updates.dueDate !== undefined ? updates.dueDate : project.dueDate;

  if (nextStartDate && nextDueDate && nextDueDate < nextStartDate) {
    throw new AppError('Due date cannot be earlier than start date', 400, 'INVALID_DATE_RANGE');
  }

  for (const field of ['name', 'description', 'status', 'startDate', 'dueDate']) {
    if (updates[field] !== undefined) {
      project[field] = updates[field];
    }
  }

  await project.save();

  await Activity.record({
    userId,
    projectId: project._id,
    entityType: 'project',
    entityId: project._id,
    action: 'PROJECT_UPDATED',
    description: `Updated project "${project.name}"`,
  });

  return populateProject(project);
}

async function deleteProject(projectId, userId) {
  const project = await Project.findById(projectId);

  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  ensureProjectOwner(project, userId);
  const projectIssues = await Issue.find({ project: projectId }).select('_id');
  const issueIds = projectIssues.map((issue) => issue._id);
  if (issueIds.length > 0) {
    await IssueComment.deleteMany({ issue: { $in: issueIds } });
    await Issue.deleteMany({ project: projectId });
  }
  await Task.deleteMany({ project: projectId });
  await Activity.deleteMany({ project: projectId });
  await project.deleteOne();
}

async function addProjectMember(projectId, userId, { userId: targetUserId, email }) {
  const project = await Project.findById(projectId);

  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  ensureProjectOwner(project, userId);

  const targetUser = targetUserId
    ? await User.findById(targetUserId)
    : await User.findOne({ email: email.trim().toLowerCase() });

  if (!targetUser) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const targetId = targetUser._id.toString();

  if (getIdString(project.owner) === targetId) {
    throw new AppError('Project owner is already part of the project', 409, 'OWNER_ALREADY_IN_PROJECT');
  }

  if (project.members.some((memberId) => getIdString(memberId) === targetId)) {
    throw new AppError('User is already a member of this project', 409, 'DUPLICATE_MEMBER');
  }

  project.members.push(targetUser._id);
  await project.save();

  return populateProject(project);
}

async function removeProjectMember(projectId, userId, memberUserId) {
  const project = await Project.findById(projectId);

  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  ensureProjectOwner(project, userId);

  if (getIdString(project.owner) === memberUserId) {
    throw new AppError('Project owner cannot be removed from the project', 400, 'CANNOT_REMOVE_OWNER');
  }

  const memberExists = project.members.some((memberId) => getIdString(memberId) === memberUserId);
  if (!memberExists) {
    throw new AppError('User is not a member of this project', 404, 'MEMBER_NOT_FOUND');
  }

  project.members = project.members.filter((memberId) => getIdString(memberId) !== memberUserId);
  await project.save();

  return populateProject(project);
}

module.exports = {
  SAFE_USER_FIELDS,
  escapeRegex,
  getIdString,
  ensureProjectOwner,
  ensureProjectAccess,
  getAuthorizedProject,
  ensureValidProjectAssignee,
  createProject,
  listProjects,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
};
