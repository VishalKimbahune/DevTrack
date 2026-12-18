const { ProjectRisk, computeRiskSeverity } = require('../models/ProjectRisk.model');
const { RiskComment } = require('../models/RiskComment.model');
const { Project } = require('../models/Project.model');
const { Activity } = require('../models/Activity.model');
const AppError = require('../utils/AppError');
const {
  SAFE_USER_FIELDS,
  escapeRegex,
  getIdString,
  getAuthorizedProject,
  ensureValidProjectAssignee,
} = require('./project.service');
const { createNotification, createUniqueNotification } = require('./notification.service');

async function populateRisk(risk) {
  return risk.populate([
    { path: 'project', select: 'name status owner' },
    { path: 'owner', select: SAFE_USER_FIELDS },
    { path: 'reportedBy', select: SAFE_USER_FIELDS },
  ]);
}

function getUtcStartOfToday() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function enrichRiskFlags(riskDoc) {
  const obj = typeof riskDoc.toJSON === 'function' ? riskDoc.toJSON() : { ...riskDoc };
  const isOpen = !['resolved', 'closed'].includes(obj.status);
  const todayUtc = getUtcStartOfToday();
  obj.isOverdue = Boolean(isOpen && obj.dueDate && new Date(obj.dueDate) < todayUtc);
  return obj;
}

async function createRisk(projectId, actor, payload) {
  const project = await getAuthorizedProject(projectId, actor.id);

  if (payload.owner && actor.role !== 'MANAGER') {
    throw new AppError('Only managers can assign risk owners', 403, 'FORBIDDEN');
  }

  const validatedOwner = await ensureValidProjectAssignee(project, payload.owner);
  const severity = computeRiskSeverity(payload.probability || 'medium', payload.impact || 'medium');

  const risk = await ProjectRisk.create({
    project: project._id,
    title: payload.title,
    description: payload.description,
    type: payload.type || 'risk',
    category: payload.category || 'technical',
    probability: payload.probability || 'medium',
    impact: payload.impact || 'medium',
    severity,
    status: 'open',
    owner: validatedOwner,
    reportedBy: actor.id,
    mitigationPlan: payload.mitigationPlan || '',
    dueDate: payload.dueDate ?? null,
  });

  await Activity.record({
    userId: actor.id,
    projectId: project._id,
    entityType: 'risk',
    entityId: risk._id,
    action: 'RISK_REPORTED',
    description: `Reported ${risk.type} "${risk.title}" (${severity})`,
    metadata: { type: risk.type, severity, category: risk.category },
  });

  if (validatedOwner) {
    await createNotification({
      recipientId: validatedOwner,
      actorId: actor.id,
      type: 'risk_assigned',
      title: 'Risk ownership assigned',
      message: `You were assigned ${risk.type} "${risk.title}" in ${project.name}.`,
      resourceType: 'risk',
      resourceId: risk._id,
      link: `/risks/${risk._id}`,
    });
  }

  if (severity === 'critical') {
    await createUniqueNotification({
      recipientId: project.owner,
      actorId: actor.id,
      type: 'critical_risk_reported',
      title: 'Critical risk reported',
      message: `Critical ${risk.type} "${risk.title}" was reported in ${project.name}.`,
      resourceType: 'risk',
      resourceId: risk._id,
      link: `/risks/${risk._id}`,
      dedupeKey: `critical_risk:${risk._id}`,
    });
  }

  if (risk.type === 'blocker' && ['high', 'critical'].includes(severity)) {
    await createUniqueNotification({
      recipientId: project.owner,
      actorId: actor.id,
      type: 'blocker_escalated',
      title: 'High-severity blocker reported',
      message: `Blocker "${risk.title}" (${severity}) requires attention in ${project.name}.`,
      resourceType: 'risk',
      resourceId: risk._id,
      link: `/risks/${risk._id}`,
      dedupeKey: `blocker_escalated:${risk._id}:${severity}`,
    });
  }

  await populateRisk(risk);
  return enrichRiskFlags(risk);
}

async function listRisksByFilter(baseFilter, { type, category, severity, status, search, page = 1, limit = 20 }) {
  const filter = { ...baseFilter };
  if (type) filter.type = type;
  if (category) filter.category = category;
  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (search) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ title: regex }, { description: regex }];
  }

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    ProjectRisk.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('project', 'name status owner')
      .populate('owner', SAFE_USER_FIELDS)
      .populate('reportedBy', SAFE_USER_FIELDS),
    ProjectRisk.countDocuments(filter),
  ]);

  return {
    risks: docs.map(enrichRiskFlags),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 1 : Math.ceil(total / limit),
    },
  };
}

async function listProjectRisks(projectId, userId, query) {
  await getAuthorizedProject(projectId, userId);
  return listRisksByFilter({ project: projectId }, query);
}

async function listAccessibleRisks(userId, query = {}) {
  const accessible = await Project.find({
    $or: [{ owner: userId }, { members: userId }],
  })
    .select('_id')
    .lean();
  const accessibleIds = accessible.map((p) => p._id.toString());

  if (query.project && !accessibleIds.includes(query.project)) {
    throw new AppError('You do not have access to this project', 403, 'FORBIDDEN');
  }

  const filter = {
    project: query.project || { $in: accessibleIds },
  };
  return listRisksByFilter(filter, query);
}

async function getRiskWithProject(riskId, userId) {
  const risk = await ProjectRisk.findById(riskId);
  if (!risk) {
    throw new AppError('Risk or blocker not found', 404, 'RISK_NOT_FOUND');
  }
  const project = await getAuthorizedProject(risk.project, userId);
  return { risk, project };
}

async function getRiskById(riskId, userId) {
  const { risk } = await getRiskWithProject(riskId, userId);
  await populateRisk(risk);
  return enrichRiskFlags(risk);
}

async function updateRisk(riskId, actor, updates) {
  const { risk, project } = await getRiskWithProject(riskId, actor.id);
  const isManager = actor.role === 'MANAGER';
  const isOwner = getIdString(risk.owner) === actor.id;
  const isReporterUnassigned = !risk.owner && getIdString(risk.reportedBy) === actor.id;

  if (!isManager) {
    if (!isOwner && !isReporterUnassigned) {
      throw new AppError(
        'Only managers or assigned risk owners can update mitigation progress',
        403,
        'FORBIDDEN'
      );
    }

    const managerOnlyFields = ['probability', 'impact', 'owner', 'type', 'category'];
    const blocked = managerOnlyFields.filter((f) => updates[f] !== undefined);
    if (blocked.length > 0) {
      throw new AppError(
        'Only managers can assign owners or change risk priority fields',
        403,
        'FORBIDDEN'
      );
    }

    if (updates.status && ['resolved', 'closed'].includes(updates.status)) {
      throw new AppError('Only managers can resolve or close risks', 403, 'FORBIDDEN');
    }
  }

  if (updates.owner !== undefined) {
    updates.owner = await ensureValidProjectAssignee(project, updates.owner);
  }

  const prevOwner = getIdString(risk.owner);
  const prevSeverity = risk.severity;

  for (const field of [
    'title',
    'description',
    'type',
    'category',
    'probability',
    'impact',
    'status',
    'owner',
    'mitigationPlan',
    'dueDate',
  ]) {
    if (updates[field] !== undefined) {
      risk[field] = updates[field];
    }
  }

  await risk.save();

  if (updates.owner !== undefined && risk.owner && risk.owner.toString() !== prevOwner) {
    await createNotification({
      recipientId: risk.owner,
      actorId: actor.id,
      type: 'risk_assigned',
      title: 'Risk assigned to you',
      message: `You were assigned ${risk.type} "${risk.title}" in ${project.name}.`,
      resourceType: 'risk',
      resourceId: risk._id,
      link: `/risks/${risk._id}`,
    });
  }

  if (risk.severity === 'critical' && prevSeverity !== 'critical') {
    const typeNotif = risk.type === 'blocker' ? 'blocker_escalated' : 'critical_risk_reported';
    await createUniqueNotification({
      recipientId: project.owner,
      actorId: actor.id,
      type: typeNotif,
      title: `${risk.type === 'blocker' ? 'Blocker' : 'Risk'} escalated to critical`,
      message: `"${risk.title}" in ${project.name} is now critical severity.`,
      resourceType: 'risk',
      resourceId: risk._id,
      link: `/risks/${risk._id}`,
      dedupeKey: `${typeNotif}:${risk._id}:critical`,
    });
  }

  await Activity.record({
    userId: actor.id,
    projectId: project._id,
    entityType: 'risk',
    entityId: risk._id,
    action: 'RISK_UPDATED',
    description: `Updated ${risk.type} "${risk.title}"`,
    metadata: { status: risk.status, severity: risk.severity },
  });

  await populateRisk(risk);
  return enrichRiskFlags(risk);
}

async function updateRiskStatus(riskId, actor, { status, mitigationPlan }) {
  return updateRisk(riskId, actor, {
    status,
    ...(mitigationPlan !== undefined ? { mitigationPlan } : {}),
  });
}

async function assignRisk(riskId, actorId, ownerId) {
  const { risk, project } = await getRiskWithProject(riskId, actorId);
  risk.owner = await ensureValidProjectAssignee(project, ownerId);
  await risk.save();

  if (risk.owner) {
    await createNotification({
      recipientId: risk.owner,
      actorId,
      type: 'risk_assigned',
      title: 'Risk ownership assigned',
      message: `You were assigned ${risk.type} "${risk.title}" in ${project.name}.`,
      resourceType: 'risk',
      resourceId: risk._id,
      link: `/risks/${risk._id}`,
    });
  }

  await Activity.record({
    userId: actorId,
    projectId: project._id,
    entityType: 'risk',
    entityId: risk._id,
    action: 'RISK_ASSIGNED',
    description: risk.owner
      ? `Assigned owner for ${risk.type} "${risk.title}"`
      : `Unassigned owner for ${risk.type} "${risk.title}"`,
    metadata: { ownerId: ownerId || null },
  });

  await populateRisk(risk);
  return enrichRiskFlags(risk);
}

async function deleteRisk(riskId, actorId) {
  const { risk } = await getRiskWithProject(riskId, actorId);
  await RiskComment.deleteMany({ risk: risk._id });
  await risk.deleteOne();

  await Activity.record({
    userId: actorId,
    projectId: risk.project,
    entityType: 'risk',
    entityId: risk._id,
    action: 'RISK_DELETED',
    description: `Deleted ${risk.type} "${risk.title}"`,
  });
}

async function addRiskComment(riskId, userId, content) {
  const { risk } = await getRiskWithProject(riskId, userId);
  const comment = await RiskComment.create({
    risk: risk._id,
    author: userId,
    content,
  });

  await Activity.record({
    userId,
    projectId: risk.project,
    entityType: 'risk',
    entityId: risk._id,
    action: 'RISK_COMMENTED',
    description: `Commented on ${risk.type} "${risk.title}"`,
  });

  return comment.populate('author', SAFE_USER_FIELDS);
}

async function listRiskComments(riskId, userId) {
  const { risk } = await getRiskWithProject(riskId, userId);
  return RiskComment.find({ risk: risk._id })
    .sort({ createdAt: 1 })
    .populate('author', SAFE_USER_FIELDS);
}

module.exports = {
  createRisk,
  listProjectRisks,
  listAccessibleRisks,
  getRiskById,
  updateRisk,
  updateRiskStatus,
  assignRisk,
  deleteRisk,
  addRiskComment,
  listRiskComments,
};
