const { Task } = require('../models/Task.model');
const { TaskComment } = require('../models/TaskComment.model');
const { Activity } = require('../models/Activity.model');
const AppError = require('../utils/AppError');
const {
  SAFE_USER_FIELDS,
  escapeRegex,
  getIdString,
  getAuthorizedProject,
  ensureValidProjectAssignee,
} = require('./project.service');
const { createNotification } = require('./notification.service');

const ALLOWED_STATUS_TRANSITIONS = {
  todo: ['todo', 'in-progress', 'in-review', 'done'],
  'in-progress': ['todo', 'in-progress', 'in-review', 'done'],
  'in-review': ['todo', 'in-progress', 'in-review', 'done'],
  done: ['todo', 'in-progress', 'in-review', 'done'],
};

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

function ensureCanModifyTask(task, user) {
  if (user.role === 'MANAGER') {
    return;
  }

  const isAssignee = getIdString(task.assignee) === user.id;
  const isOwnUnassignedTask = !task.assignee && getIdString(task.createdBy) === user.id;

  if (!isAssignee && !isOwnUnassignedTask) {
    throw new AppError(
      'Employees can only update tasks assigned to them',
      403,
      'FORBIDDEN'
    );
  }
}

async function createTask(projectId, actor, payload) {
  const project = await getAuthorizedProject(projectId, actor.id);

  if (
    actor.role !== 'MANAGER' &&
    payload.assignee &&
    String(payload.assignee) !== String(actor.id)
  ) {
    throw new AppError('Employees cannot assign tasks to other employees', 403, 'FORBIDDEN');
  }

  const validatedAssignee = await ensureValidProjectAssignee(project, payload.assignee);

  const task = await Task.create({
    title: payload.title,
    description: payload.description || '',
    project: project._id,
    assignee: validatedAssignee,
    createdBy: actor.id,
    status: payload.status || 'todo',
    priority: payload.priority || 'medium',
    dueDate: payload.dueDate ?? null,
  });

  await Activity.record({
    userId: actor.id,
    projectId: project._id,
    entityType: 'task',
    entityId: task._id,
    action: 'TASK_CREATED',
    description: `Created task "${task.title}"`,
    metadata: { title: task.title, priority: task.priority },
  });

  if (validatedAssignee) {
    await createNotification({
      recipientId: validatedAssignee,
      actorId: actor.id,
      type: 'task_assigned',
      title: 'New task assigned',
      message: `You were assigned task "${task.title}" in ${project.name}.`,
      resourceType: 'task',
      resourceId: task._id,
      link: `/projects/${project._id}/tasks`,
    });
  }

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

async function updateTask(taskId, actor, updates) {
  const { task, project } = await getAuthorizedTaskWithProject(taskId, actor.id);
  ensureCanModifyTask(task, actor);

  if (updates.assignee !== undefined) {
    if (actor.role !== 'MANAGER') {
      throw new AppError('Only managers can assign or reassign tasks', 403, 'FORBIDDEN');
    }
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
  const previousAssignee = getIdString(task.assignee);

  for (const field of ['title', 'description', 'status', 'priority', 'assignee', 'dueDate']) {
    if (updates[field] !== undefined) {
      task[field] = updates[field];
    }
  }

  await task.save();

  const completedNow = previousStatus !== 'done' && task.status === 'done';
  await Activity.record({
    userId: actor.id,
    projectId: task.project,
    entityType: 'task',
    entityId: task._id,
    action: completedNow ? 'TASK_COMPLETED' : 'TASK_UPDATED',
    description: completedNow
      ? `Completed task "${task.title}"`
      : `Updated task "${task.title}"`,
    metadata: { status: task.status },
  });

  const nextAssignee = getIdString(task.assignee);
  if (updates.assignee !== undefined && nextAssignee && nextAssignee !== previousAssignee) {
    await createNotification({
      recipientId: nextAssignee,
      actorId: actor.id,
      type: 'task_assigned',
      title: 'Task assigned to you',
      message: `You were assigned task "${task.title}" in ${project.name}.`,
      resourceType: 'task',
      resourceId: task._id,
      link: `/projects/${project._id}/tasks`,
    });
  }

  return populateTask(task);
}

async function updateTaskStatus(taskId, actor, nextStatus) {
  const { task } = await getAuthorizedTaskWithProject(taskId, actor.id);
  ensureCanModifyTask(task, actor);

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
    userId: actor.id,
    projectId: task.project,
    entityType: 'task',
    entityId: task._id,
    action: nextStatus === 'done' ? 'TASK_COMPLETED' : 'TASK_UPDATED',
    description:
      nextStatus === 'done'
        ? `Completed task "${task.title}"`
        : `Moved task "${task.title}" to ${nextStatus}`,
    metadata: { status: nextStatus },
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
    metadata: { assigneeId: assigneeId || null },
  });

  if (task.assignee) {
    await createNotification({
      recipientId: task.assignee,
      actorId: userId,
      type: 'task_assigned',
      title: 'Task assigned to you',
      message: `You were assigned task "${task.title}" in ${project.name}.`,
      resourceType: 'task',
      resourceId: task._id,
      link: `/projects/${project._id}/tasks`,
    });
  }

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

  await TaskComment.deleteMany({ task: task._id });
  await task.deleteOne();

  await Activity.record({
    userId,
    projectId: task.project,
    entityType: 'task',
    entityId: task._id,
    action: 'TASK_DELETED',
    description: `Deleted task "${task.title}"`,
  });
}

async function addTaskComment(taskId, userId, content) {
  const { task } = await getAuthorizedTaskWithProject(taskId, userId);

  const comment = await TaskComment.create({
    task: task._id,
    author: userId,
    content,
  });

  await Activity.record({
    userId,
    projectId: task.project,
    entityType: 'task',
    entityId: task._id,
    action: 'TASK_COMMENTED',
    description: `Commented on task "${task.title}"`,
  });

  return comment.populate('author', SAFE_USER_FIELDS);
}

async function listTaskComments(taskId, userId) {
  const { task } = await getAuthorizedTaskWithProject(taskId, userId);

  return TaskComment.find({ task: task._id })
    .sort({ createdAt: 1 })
    .populate('author', SAFE_USER_FIELDS);
}

module.exports = {
  createTask,
  listProjectTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  assignTask,
  deleteTask,
  addTaskComment,
  listTaskComments,
};
