const { Task } = require('../models/Task.model');
const { Project } = require('../models/Project.model');
const { Activity } = require('../models/Activity.model');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const {
  SAFE_USER_FIELDS,
  escapeRegex,
  getIdString,
  ensureProjectAccess,
} = require('./project.service');

const ALLOWED_STATUS_TRANSITIONS = {
  todo: ['todo', 'in-progress', 'in-review', 'done'],
  'in-progress': ['todo', 'in-progress', 'in-review', 'done'],
  'in-review': ['todo', 'in-progress', 'in-review', 'done'],
  done: ['todo', 'in-progress', 'in-review', 'done'],
};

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

async function populateTask(task) {
  return task.populate([
    { path: 'assignee', select: SAFE_USER_FIELDS },
    { path: 'createdBy', select: SAFE_USER_FIELDS },
  ]);
}

async function getAuthorizedTaskWithProject(taskId, userId) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
  }

  const project = await getAuthorizedProject(task.project, userId);
  return { task, project };
}

async function createTask(projectId, userId, payload) {
  const project = await getAuthorizedProject(projectId, userId);
  const validatedAssignee = await ensureValidProjectAssignee(project, payload.assignee);

  const task = await Task.create({
    title: payload.title,
    description: payload.description || '',
    project: project._id,
    assignee: validatedAssignee,
    createdBy: userId,
    status: payload.status || 'todo',
    priority: payload.priority || 'medium',
    dueDate: payload.dueDate ?? null,
  });

  await Activity.record({
    userId,
    projectId: project._id,
    entityType: 'task',
    entityId: task._id,
    action: 'TASK_CREATED',
    description: `Created task "${task.title}"`,
  });

  return populateTask(task);
}

async function listProjectTasks(
  projectId,
  userId,
  { search, status, priority, assignee, page = 1, limit = 50 }
) {
  await getAuthorizedProject(projectId, userId);

  const filter = { project: projectId };

  if (search) {
    filter.title = { $regex: escapeRegex(search), $options: 'i' };
  }

  if (status) {
    filter.status = status;
  }

  if (priority) {
    filter.priority = priority;
  }

  if (assignee === 'unassigned') {
    filter.assignee = null;
  } else if (assignee) {
    filter.assignee = assignee;
  }

  const skip = (page - 1) * limit;

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('assignee', SAFE_USER_FIELDS)
      .populate('createdBy', SAFE_USER_FIELDS),
    Task.countDocuments(filter),
  ]);

  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    tasks,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

async function getTaskById(taskId, userId) {
  const { task } = await getAuthorizedTaskWithProject(taskId, userId);
  return populateTask(task);
}

async function updateTask(taskId, userId, updates) {
  const { task, project } = await getAuthorizedTaskWithProject(taskId, userId);

  if (updates.assignee !== undefined) {
    updates.assignee = await ensureValidProjectAssignee(project, updates.assignee);
  }

  if (updates.status !== undefined) {
    const allowedNext = ALLOWED_STATUS_TRANSITIONS[task.status] || [];
    if (!allowedNext.includes(updates.status)) {
      throw new AppError(
        `Invalid status transition from ${task.status} to ${updates.status}`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }
  }

  const previousStatus = task.status;

  for (const field of ['title', 'description', 'status', 'priority', 'assignee', 'dueDate']) {
    if (updates[field] !== undefined) {
      task[field] = updates[field];
    }
  }

  await task.save();

  const completedNow = previousStatus !== 'done' && task.status === 'done';
  await Activity.record({
    userId,
    projectId: task.project,
    entityType: 'task',
    entityId: task._id,
    action: completedNow ? 'TASK_COMPLETED' : 'TASK_UPDATED',
    description: completedNow
      ? `Completed task "${task.title}"`
      : `Updated task "${task.title}"`,
  });

  return populateTask(task);
}

async function updateTaskStatus(taskId, userId, nextStatus) {
  const { task } = await getAuthorizedTaskWithProject(taskId, userId);

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[task.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new AppError(
      `Invalid status transition from ${task.status} to ${nextStatus}`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  task.status = nextStatus;
  await task.save();

  await Activity.record({
    userId,
    projectId: task.project,
    entityType: 'task',
    entityId: task._id,
    action: nextStatus === 'done' ? 'TASK_COMPLETED' : 'TASK_UPDATED',
    description:
      nextStatus === 'done'
        ? `Completed task "${task.title}"`
        : `Moved task "${task.title}" to ${nextStatus}`,
  });

  return populateTask(task);
}

async function assignTask(taskId, userId, assigneeId) {
  const { task, project } = await getAuthorizedTaskWithProject(taskId, userId);

  task.assignee = await ensureValidProjectAssignee(project, assigneeId);
  await task.save();

  await Activity.record({
    userId,
    projectId: task.project,
    entityType: 'task',
    entityId: task._id,
    action: 'TASK_ASSIGNED',
    description: task.assignee
      ? `Assigned task "${task.title}"`
      : `Unassigned task "${task.title}"`,
  });

  return populateTask(task);
}

async function deleteTask(taskId, userId) {
  const { task, project } = await getAuthorizedTaskWithProject(taskId, userId);

  const isProjectOwner = getIdString(project.owner) === userId;
  const isTaskCreator = getIdString(task.createdBy) === userId;

  if (!isProjectOwner && !isTaskCreator) {
    throw new AppError(
      'Only the project owner or task creator can delete this task',
      403,
      'FORBIDDEN'
    );
  }

  await task.deleteOne();
}

module.exports = {
  createTask,
  listProjectTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  assignTask,
  deleteTask,
};
