const { Milestone } = require('../models/Milestone.model');
const { Project } = require('../models/Project.model');
const { Task } = require('../models/Task.model');
const { Activity } = require('../models/Activity.model');
const AppError = require('../utils/AppError');
const {
  SAFE_USER_FIELDS,
  escapeRegex,
  getAuthorizedProject,
  ensureValidProjectAssignee,
} = require('./project.service');
const { createUniqueNotification } = require('./notification.service');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function getUtcStartOfToday() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function validateProjectTasks(projectId, taskIds = []) {
  if (!taskIds || taskIds.length === 0) return [];
  const uniqueIds = Array.from(new Set(taskIds.map(String)));
  const tasks = await Task.find({ _id: { $in: uniqueIds } }).select('_id project');

  if (tasks.length !== uniqueIds.length) {
    throw new AppError('One or more linked tasks were not found', 404, 'TASK_NOT_FOUND');
  }

  const wrongProject = tasks.find((t) => t.project.toString() !== projectId.toString());
  if (wrongProject) {
    throw new AppError(
      'Cannot link tasks belonging to a different project',
      400,
      'CROSS_PROJECT_TASK'
    );
  }

  return uniqueIds;
}

function computeMilestoneProgress(milestoneDoc) {
  const tasks = Array.isArray(milestoneDoc.linkedTasks) ? milestoneDoc.linkedTasks : [];
  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter((t) => t.status === 'done').length;
  const incompleteTasksCount = totalTasksCount - completedTasksCount;
  const progressPercentage =
    totalTasksCount === 0
      ? milestoneDoc.status === 'completed'
        ? 100
        : 0
      : Math.round((completedTasksCount / totalTasksCount) * 100);

  return {
    totalTasksCount,
    completedTasksCount,
    incompleteTasksCount,
    progressPercentage,
  };
}

function resolveMilestoneStatus(milestoneDoc, progress) {
  const todayUtc = getUtcStartOfToday();

  if (
    milestoneDoc.status === 'completed' ||
    (progress.totalTasksCount > 0 && progress.completedTasksCount === progress.totalTasksCount)
  ) {
    return 'completed';
  }

  if (milestoneDoc.dueDate && new Date(milestoneDoc.dueDate) < todayUtc) {
    return 'overdue';
  }

  if (progress.totalTasksCount > 0 && progress.completedTasksCount > 0) {
    return 'in-progress';
  }

  if (milestoneDoc.status === 'overdue') {
    return milestoneDoc.startDate && new Date(milestoneDoc.startDate) <= todayUtc
      ? 'in-progress'
      : 'upcoming';
  }

  return milestoneDoc.status || 'upcoming';
}

async function emitDeadlineNotificationsIfNeeded(milestone, actorId = null) {
  if (!milestone || milestone.status === 'completed' || !milestone.dueDate) return;

  const todayUtc = getUtcStartOfToday();
  const approachingEnd = new Date(todayUtc.getTime() + 3 * MS_PER_DAY);
  const due = new Date(milestone.dueDate);
  const dueIso = due.toISOString().slice(0, 10);

  const projectDoc = await Project.findById(milestone.project?._id || milestone.project).select(
    'name owner'
  );
  if (!projectDoc) return;

  const recipientIds = Array.from(
    new Set(
      [milestone.owner?._id || milestone.owner, projectDoc.owner]
        .filter(Boolean)
        .map(String)
    )
  );

  if (due < todayUtc) {
    await Promise.all(
      recipientIds.map((recipientId) =>
        createUniqueNotification({
          recipientId,
          actorId,
          type: 'milestone_overdue',
          title: 'Milestone overdue',
          message: `Milestone "${milestone.name}" in ${projectDoc.name} is overdue (due ${dueIso}).`,
          resourceType: 'milestone',
          resourceId: milestone._id,
          link: `/milestones/${milestone._id}`,
          allowSelf: true,
          dedupeKey: `milestone_overdue:${milestone._id}:${dueIso}`,
        })
      )
    );
  } else if (due >= todayUtc && due <= approachingEnd) {
    await Promise.all(
      recipientIds.map((recipientId) =>
        createUniqueNotification({
          recipientId,
          actorId,
          type: 'milestone_approaching',
          title: 'Milestone deadline approaching',
          message: `Milestone "${milestone.name}" in ${projectDoc.name} is due on ${dueIso}.`,
          resourceType: 'milestone',
          resourceId: milestone._id,
          link: `/milestones/${milestone._id}`,
          allowSelf: true,
          dedupeKey: `milestone_approaching:${milestone._id}:${dueIso}`,
        })
      )
    );
  }
}

async function populateAndSyncMilestone(milestone, { checkAlerts = true } = {}) {
  await milestone.populate([
    { path: 'project', select: 'name status owner' },
    { path: 'owner', select: SAFE_USER_FIELDS },
    { path: 'linkedTasks', select: 'title status priority assignee dueDate' },
  ]);

  const progress = computeMilestoneProgress(milestone);
  const nextStatus = resolveMilestoneStatus(milestone, progress);

  let changed = false;
  if (milestone.status !== nextStatus) {
    milestone.status = nextStatus;
    changed = true;
  }
  if (nextStatus === 'completed' && !milestone.completedAt) {
    milestone.completedAt = new Date();
    changed = true;
  } else if (nextStatus !== 'completed' && milestone.completedAt) {
    milestone.completedAt = null;
    changed = true;
  }

  if (changed) {
    await Milestone.updateOne(
      { _id: milestone._id },
      { $set: { status: milestone.status, completedAt: milestone.completedAt } }
    );
  }

  if (checkAlerts) {
    await emitDeadlineNotificationsIfNeeded(milestone);
  }

  const obj = milestone.toJSON();
  return {
    ...obj,
    ...progress,
  };
}

async function createMilestone(projectId, actorId, payload) {
  const project = await getAuthorizedProject(projectId, actorId);
  const validatedOwner = await ensureValidProjectAssignee(project, payload.owner);
  const validatedTaskIds = await validateProjectTasks(project._id, payload.linkedTasks);

  const milestone = await Milestone.create({
    project: project._id,
    name: payload.name,
    description: payload.description || '',
    startDate: payload.startDate ?? null,
    dueDate: payload.dueDate,
    status: payload.status || 'upcoming',
    owner: validatedOwner || actorId,
    linkedTasks: validatedTaskIds,
  });

  const enriched = await populateAndSyncMilestone(milestone, { checkAlerts: true });

  await Activity.record({
    userId: actorId,
    projectId: project._id,
    entityType: 'milestone',
    entityId: milestone._id,
    action: 'MILESTONE_CREATED',
    description: `Created milestone "${milestone.name}"`,
    metadata: { dueDate: milestone.dueDate, taskCount: validatedTaskIds.length },
  });

  return enriched;
}

async function listProjectMilestones(projectId, userId, { status, search, page = 1, limit = 20 } = {}) {
  await getAuthorizedProject(projectId, userId);

  const filter = { project: projectId };
  if (status) filter.status = status;
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    Milestone.find(filter).sort({ dueDate: 1, createdAt: -1 }).skip(skip).limit(limit),
    Milestone.countDocuments(filter),
  ]);

  const milestones = await Promise.all(
    docs.map((doc) => populateAndSyncMilestone(doc, { checkAlerts: true }))
  );

  return {
    milestones,
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 1 : Math.ceil(total / limit),
    },
  };
}

async function listAccessibleMilestones(userId, { project, status, search, page = 1, limit = 20 } = {}) {
  const accessibleProjects = await Project.find({
    $or: [{ owner: userId }, { members: userId }],
  })
    .select('_id')
    .lean();

  const accessibleIds = accessibleProjects.map((p) => p._id.toString());
  if (project) {
    if (!accessibleIds.includes(project)) {
      throw new AppError('You do not have access to this project', 403, 'FORBIDDEN');
    }
  }

  const filter = {
    project: project || { $in: accessibleIds },
  };
  if (status) filter.status = status;
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    Milestone.find(filter).sort({ dueDate: 1, createdAt: -1 }).skip(skip).limit(limit),
    Milestone.countDocuments(filter),
  ]);

  const milestones = await Promise.all(
    docs.map((doc) => populateAndSyncMilestone(doc, { checkAlerts: true }))
  );

  return {
    milestones,
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 1 : Math.ceil(total / limit),
    },
  };
}

async function getMilestoneById(milestoneId, userId) {
  const milestone = await Milestone.findById(milestoneId);
  if (!milestone) {
    throw new AppError('Milestone not found', 404, 'MILESTONE_NOT_FOUND');
  }

  await getAuthorizedProject(milestone.project, userId);
  return populateAndSyncMilestone(milestone, { checkAlerts: true });
}

async function updateMilestone(milestoneId, actorId, updates) {
  const milestone = await Milestone.findById(milestoneId);
  if (!milestone) {
    throw new AppError('Milestone not found', 404, 'MILESTONE_NOT_FOUND');
  }

  const project = await getAuthorizedProject(milestone.project, actorId);

  const nextStart = updates.startDate !== undefined ? updates.startDate : milestone.startDate;
  const nextDue = updates.dueDate !== undefined ? updates.dueDate : milestone.dueDate;
  if (nextStart && nextDue && new Date(nextDue) < new Date(nextStart)) {
    throw new AppError('Due date cannot be earlier than start date', 400, 'INVALID_DATE_RANGE');
  }

  if (updates.owner !== undefined) {
    updates.owner = await ensureValidProjectAssignee(project, updates.owner);
  }

  for (const field of ['name', 'description', 'startDate', 'dueDate', 'status', 'owner']) {
    if (updates[field] !== undefined) {
      milestone[field] = updates[field];
    }
  }

  await milestone.save();
  const enriched = await populateAndSyncMilestone(milestone, { checkAlerts: true });

  await Activity.record({
    userId: actorId,
    projectId: project._id,
    entityType: 'milestone',
    entityId: milestone._id,
    action: 'MILESTONE_UPDATED',
    description: `Updated milestone "${milestone.name}"`,
    metadata: { status: enriched.status },
  });

  return enriched;
}

async function updateMilestoneTasks(milestoneId, actorId, linkedTasks) {
  const milestone = await Milestone.findById(milestoneId);
  if (!milestone) {
    throw new AppError('Milestone not found', 404, 'MILESTONE_NOT_FOUND');
  }

  const project = await getAuthorizedProject(milestone.project, actorId);
  const validatedTaskIds = await validateProjectTasks(project._id, linkedTasks);

  milestone.linkedTasks = validatedTaskIds;
  await milestone.save();

  const enriched = await populateAndSyncMilestone(milestone, { checkAlerts: true });

  await Activity.record({
    userId: actorId,
    projectId: project._id,
    entityType: 'milestone',
    entityId: milestone._id,
    action: 'MILESTONE_TASKS_UPDATED',
    description: `Updated linked tasks (${validatedTaskIds.length}) for milestone "${milestone.name}"`,
  });

  return enriched;
}

async function deleteMilestone(milestoneId, actorId) {
  const milestone = await Milestone.findById(milestoneId);
  if (!milestone) {
    throw new AppError('Milestone not found', 404, 'MILESTONE_NOT_FOUND');
  }

  await getAuthorizedProject(milestone.project, actorId);
  await milestone.deleteOne();

  await Activity.record({
    userId: actorId,
    projectId: milestone.project,
    entityType: 'milestone',
    entityId: milestone._id,
    action: 'MILESTONE_DELETED',
    description: `Deleted milestone "${milestone.name}"`,
  });
}

module.exports = {
  createMilestone,
  listProjectMilestones,
  listAccessibleMilestones,
  getMilestoneById,
  updateMilestone,
  updateMilestoneTasks,
  deleteMilestone,
};
