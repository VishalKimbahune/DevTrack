const { Issue } = require('../models/Issue.model');
const { IssueComment } = require('../models/IssueComment.model');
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

const ALLOWED_ISSUE_STATUS_TRANSITIONS = {
  open: ['open', 'in-progress', 'resolved', 'closed'],
  'in-progress': ['open', 'in-progress', 'resolved', 'closed'],
  resolved: ['open', 'in-progress', 'resolved', 'closed'],
  closed: ['open', 'in-progress', 'resolved', 'closed'],
};

async function populateIssue(issue) {
  return issue.populate([
    { path: 'project', select: 'name status' },
    { path: 'reporter', select: SAFE_USER_FIELDS },
    { path: 'assignee', select: SAFE_USER_FIELDS },
  ]);
}

async function getAuthorizedIssueWithProject(issueId, userId) {
  const issue = await Issue.findById(issueId);
  if (!issue) {
    throw new AppError('Issue not found', 404, 'ISSUE_NOT_FOUND');
  }

  const project = await getAuthorizedProject(issue.project, userId);
  return { issue, project };
}

async function createIssue(projectId, actor, payload) {
  const project = await getAuthorizedProject(projectId, actor.id);

  if (payload.assignee && actor.role !== 'MANAGER') {
    throw new AppError('Only managers can assign issues', 403, 'FORBIDDEN');
  }

  const validatedAssignee = await ensureValidProjectAssignee(project, payload.assignee);

  const issue = await Issue.create({
    title: payload.title,
    description: payload.description,
    project: project._id,
    reporter: actor.id,
    assignee: validatedAssignee,
    type: payload.type || 'bug',
    severity: payload.severity || 'medium',
    status: payload.status || 'open',
    dueDate: payload.dueDate ?? null,
  });

  await Activity.record({
    userId: actor.id,
    projectId: project._id,
    entityType: 'issue',
    entityId: issue._id,
    action: 'ISSUE_REPORTED',
    description: `Reported issue "${issue.title}"`,
    metadata: { severity: issue.severity, type: issue.type },
  });

  await createNotification({
    recipientId: project.owner,
    actorId: actor.id,
    type: 'issue_reported',
    title: 'New issue reported',
    message: `${actor.name} reported "${issue.title}" (${issue.severity}) in ${project.name}.`,
    resourceType: 'issue',
    resourceId: issue._id,
    link: `/issues/${issue._id}`,
  });

  if (validatedAssignee) {
    await createNotification({
      recipientId: validatedAssignee,
      actorId: actor.id,
      type: 'issue_assigned',
      title: 'Issue assigned to you',
      message: `You were assigned issue "${issue.title}" in ${project.name}.`,
      resourceType: 'issue',
      resourceId: issue._id,
      link: `/issues/${issue._id}`,
    });
  }

  return populateIssue(issue);
}

async function listProjectIssues(
  projectId,
  userId,
  { search, type, severity, status, assignee, page = 1, limit = 10 }
) {
  await getAuthorizedProject(projectId, userId);

  const filter = { project: projectId };

  if (search) {
    filter.title = { $regex: escapeRegex(search), $options: 'i' };
  }

  if (type) filter.type = type;
  if (severity) filter.severity = severity;
  if (status) filter.status = status;

  if (assignee === 'unassigned') {
    filter.assignee = null;
  } else if (assignee) {
    filter.assignee = assignee;
  }

  const skip = (page - 1) * limit;

  const [issues, total] = await Promise.all([
    Issue.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('project', 'name status')
      .populate('reporter', SAFE_USER_FIELDS)
      .populate('assignee', SAFE_USER_FIELDS),
    Issue.countDocuments(filter),
  ]);

  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    issues,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

async function getIssueById(issueId, userId) {
  const { issue } = await getAuthorizedIssueWithProject(issueId, userId);
  return populateIssue(issue);
}

async function updateIssue(issueId, actor, updates) {
  const { issue, project } = await getAuthorizedIssueWithProject(issueId, actor.id);

  if (actor.role !== 'MANAGER') {
    if (updates.assignee !== undefined) {
      throw new AppError('Only managers can assign issues', 403, 'FORBIDDEN');
    }
    if (updates.status !== undefined && ['resolved', 'closed'].includes(updates.status)) {
      throw new AppError('Only managers can resolve or close issues', 403, 'FORBIDDEN');
    }
    const isReporter = getIdString(issue.reporter) === actor.id;
    const isAssignee = getIdString(issue.assignee) === actor.id;
    if (!isReporter && !isAssignee) {
      throw new AppError(
        'Employees can only update issues they reported or are assigned to',
        403,
        'FORBIDDEN'
      );
    }
  }

  if (updates.assignee !== undefined) {
    updates.assignee = await ensureValidProjectAssignee(project, updates.assignee);
  }

  if (updates.status !== undefined) {
    const allowedNext = ALLOWED_ISSUE_STATUS_TRANSITIONS[issue.status] || [];
    if (!allowedNext.includes(updates.status)) {
      throw new AppError(
        `Invalid status transition from ${issue.status} to ${updates.status}`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }
  }

  const previousStatus = issue.status;
  const previousAssignee = getIdString(issue.assignee);

  for (const field of ['title', 'description', 'type', 'severity', 'status', 'assignee', 'dueDate']) {
    if (updates[field] !== undefined) {
      issue[field] = updates[field];
    }
  }

  await issue.save();

  const resolvedNow =
    !['resolved', 'closed'].includes(previousStatus) &&
    ['resolved', 'closed'].includes(issue.status);
  await Activity.record({
    userId: actor.id,
    projectId: issue.project,
    entityType: 'issue',
    entityId: issue._id,
    action: resolvedNow ? 'ISSUE_RESOLVED' : 'ISSUE_UPDATED',
    description: resolvedNow
      ? `Resolved issue "${issue.title}"`
      : `Updated issue "${issue.title}"`,
    metadata: { status: issue.status, severity: issue.severity },
  });

  const nextAssignee = getIdString(issue.assignee);
  if (updates.assignee !== undefined && nextAssignee && nextAssignee !== previousAssignee) {
    await createNotification({
      recipientId: nextAssignee,
      actorId: actor.id,
      type: 'issue_assigned',
      title: 'Issue assigned to you',
      message: `You were assigned issue "${issue.title}" in ${project.name}.`,
      resourceType: 'issue',
      resourceId: issue._id,
      link: `/issues/${issue._id}`,
    });
  }

  if (updates.status !== undefined && issue.status !== previousStatus) {
    await createNotification({
      recipientId: issue.reporter,
      actorId: actor.id,
      type: 'issue_status_updated',
      title: 'Issue status updated',
      message: `Issue "${issue.title}" in ${project.name} is now ${issue.status}.`,
      resourceType: 'issue',
      resourceId: issue._id,
      link: `/issues/${issue._id}`,
    });
  }

  return populateIssue(issue);
}

async function updateIssueStatus(issueId, actor, nextStatus) {
  const { issue, project } = await getAuthorizedIssueWithProject(issueId, actor.id);

  if (actor.role !== 'MANAGER') {
    if (['resolved', 'closed'].includes(nextStatus)) {
      throw new AppError('Only managers can resolve or close issues', 403, 'FORBIDDEN');
    }
    const isReporter = getIdString(issue.reporter) === actor.id;
    const isAssignee = getIdString(issue.assignee) === actor.id;
    if (!isReporter && !isAssignee) {
      throw new AppError(
        'Employees can only update status on issues they reported or are assigned to',
        403,
        'FORBIDDEN'
      );
    }
  }

  const allowedNext = ALLOWED_ISSUE_STATUS_TRANSITIONS[issue.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new AppError(
      `Invalid status transition from ${issue.status} to ${nextStatus}`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  issue.status = nextStatus;
  await issue.save();

  const isResolved = nextStatus === 'resolved' || nextStatus === 'closed';
  await Activity.record({
    userId: actor.id,
    projectId: issue.project,
    entityType: 'issue',
    entityId: issue._id,
    action: isResolved ? 'ISSUE_RESOLVED' : 'ISSUE_UPDATED',
    description: isResolved
      ? `Marked issue "${issue.title}" as ${nextStatus}`
      : `Updated issue "${issue.title}" status to ${nextStatus}`,
    metadata: { status: nextStatus },
  });

  await createNotification({
    recipientId: issue.reporter,
    actorId: actor.id,
    type: 'issue_status_updated',
    title: 'Issue status updated',
    message: `Issue "${issue.title}" in ${project.name} is now ${nextStatus}.`,
    resourceType: 'issue',
    resourceId: issue._id,
    link: `/issues/${issue._id}`,
  });

  return populateIssue(issue);
}

async function assignIssue(issueId, userId, assigneeId) {
  const { issue, project } = await getAuthorizedIssueWithProject(issueId, userId);

  issue.assignee = await ensureValidProjectAssignee(project, assigneeId);
  await issue.save();

  await Activity.record({
    userId,
    projectId: issue.project,
    entityType: 'issue',
    entityId: issue._id,
    action: 'ISSUE_ASSIGNED',
    description: issue.assignee
      ? `Assigned issue "${issue.title}"`
      : `Unassigned issue "${issue.title}"`,
    metadata: { assigneeId: assigneeId || null },
  });

  if (issue.assignee) {
    await createNotification({
      recipientId: issue.assignee,
      actorId: userId,
      type: 'issue_assigned',
      title: 'Issue assigned to you',
      message: `You were assigned issue "${issue.title}" in ${project.name}.`,
      resourceType: 'issue',
      resourceId: issue._id,
      link: `/issues/${issue._id}`,
    });
  }

  return populateIssue(issue);
}

/**
 * Delete an issue and cascade-delete its comments.
 * Deletion is restricted to the project owner (manager) or the issue reporter.
 */
async function deleteIssue(issueId, userId) {
  const { issue, project } = await getAuthorizedIssueWithProject(issueId, userId);

  const isProjectOwner = getIdString(project.owner) === userId;
  const isReporter = getIdString(issue.reporter) === userId;

  if (!isProjectOwner && !isReporter) {
    throw new AppError(
      'Only the project owner or issue reporter can delete this issue',
      403,
      'FORBIDDEN'
    );
  }

  await IssueComment.deleteMany({ issue: issue._id });
  await issue.deleteOne();

  await Activity.record({
    userId,
    projectId: issue.project,
    entityType: 'issue',
    entityId: issue._id,
    action: 'ISSUE_DELETED',
    description: `Deleted issue "${issue.title}"`,
  });
}

async function addIssueComment(issueId, userId, content) {
  const { issue } = await getAuthorizedIssueWithProject(issueId, userId);

  const comment = await IssueComment.create({
    issue: issue._id,
    author: userId,
    content,
  });

  await Activity.record({
    userId,
    projectId: issue.project,
    entityType: 'issue',
    entityId: issue._id,
    action: 'ISSUE_COMMENTED',
    description: `Commented on issue "${issue.title}"`,
  });

  return comment.populate('author', SAFE_USER_FIELDS);
}

async function listIssueComments(issueId, userId) {
  const { issue } = await getAuthorizedIssueWithProject(issueId, userId);

  return IssueComment.find({ issue: issue._id })
    .sort({ createdAt: 1 })
    .populate('author', SAFE_USER_FIELDS);
}

module.exports = {
  createIssue,
  listProjectIssues,
  getIssueById,
  updateIssue,
  updateIssueStatus,
  assignIssue,
  deleteIssue,
  addIssueComment,
  listIssueComments,
};
