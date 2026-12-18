const { Team } = require('../models/Team.model');
const { Department } = require('../models/Department.model');
const { Activity } = require('../models/Activity.model');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const { SAFE_PROFILE_FIELDS, verifyActiveUser } = require('./department.service');

async function populateTeam(team) {
  return team.populate([
    { path: 'department', select: 'name status' },
    { path: 'lead', select: SAFE_PROFILE_FIELDS },
    { path: 'members', select: SAFE_PROFILE_FIELDS },
  ]);
}

async function listTeams({ department } = {}) {
  const filter = {};
  if (department) {
    filter.department = department;
  }

  return Team.find(filter)
    .sort({ name: 1 })
    .populate('department', 'name status')
    .populate('lead', SAFE_PROFILE_FIELDS)
    .populate('members', SAFE_PROFILE_FIELDS);
}

async function getTeamById(teamId) {
  const team = await Team.findById(teamId);
  if (!team) {
    throw new AppError('Team not found', 404, 'TEAM_NOT_FOUND');
  }

  return populateTeam(team);
}

async function createTeam(actorId, payload) {
  const department = await Department.findById(payload.department);
  if (!department) {
    throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
  }

  const existing = await Team.findOne({
    department: payload.department,
    name: { $regex: `^${payload.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  });
  if (existing) {
    throw new AppError('A team with this name already exists in this department', 409, 'DUPLICATE_TEAM');
  }

  if (payload.lead) {
    await verifyActiveUser(payload.lead, 'Team lead');
  }

  const uniqueMemberIds = Array.from(
    new Set([...(payload.members || []), ...(payload.lead ? [payload.lead] : [])])
  );

  for (const memberId of uniqueMemberIds) {
    await verifyActiveUser(memberId, 'Team member');
  }

  const team = await Team.create({
    name: payload.name,
    description: payload.description || '',
    department: department._id,
    lead: payload.lead ?? null,
    members: uniqueMemberIds,
  });

  if (uniqueMemberIds.length > 0) {
    await Team.updateMany(
      { _id: { $ne: team._id }, members: { $in: uniqueMemberIds } },
      { $pull: { members: { $in: uniqueMemberIds } } }
    );
    await User.updateMany(
      { _id: { $in: uniqueMemberIds } },
      { $set: { team: team._id, department: department._id } }
    );
  }

  await Activity.record({
    userId: actorId,
    entityType: 'team',
    entityId: team._id,
    action: 'TEAM_CREATED',
    description: `Created team "${team.name}"`,
    metadata: { teamName: team.name, departmentId: department._id.toString() },
  });

  return populateTeam(team);
}

async function updateTeam(teamId, actorId, updates) {
  const team = await Team.findById(teamId);
  if (!team) {
    throw new AppError('Team not found', 404, 'TEAM_NOT_FOUND');
  }

  const targetDeptId = updates.department || team.department.toString();
  if (updates.department) {
    const dept = await Department.findById(updates.department);
    if (!dept) {
      throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
    }
  }

  if (updates.name || updates.department) {
    const checkName = updates.name || team.name;
    const dup = await Team.findOne({
      _id: { $ne: teamId },
      department: targetDeptId,
      name: { $regex: `^${checkName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });
    if (dup) {
      throw new AppError('A team with this name already exists in this department', 409, 'DUPLICATE_TEAM');
    }
  }

  if (updates.lead) {
    await verifyActiveUser(updates.lead, 'Team lead');
    const leadAlreadyMember = team.members.some((m) => m.toString() === updates.lead);
    if (!leadAlreadyMember) {
      team.members.push(updates.lead);
    }
  }

  for (const field of ['name', 'description', 'department', 'lead']) {
    if (updates[field] !== undefined) {
      team[field] = updates[field];
    }
  }

  await team.save();

  if (updates.lead) {
    await Team.updateMany(
      { _id: { $ne: team._id }, members: updates.lead },
      { $pull: { members: updates.lead } }
    );
    await User.updateOne(
      { _id: updates.lead },
      { $set: { team: team._id, department: team.department } }
    );
  }

  if (updates.department && team.members.length > 0) {
    await User.updateMany(
      { _id: { $in: team.members } },
      { $set: { department: team.department } }
    );
  }

  await Activity.record({
    userId: actorId,
    entityType: 'team',
    entityId: team._id,
    action: 'TEAM_UPDATED',
    description: `Updated team "${team.name}"`,
    metadata: { teamName: team.name },
  });

  return populateTeam(team);
}

async function addTeamMember(teamId, actorId, userId) {
  const team = await Team.findById(teamId);
  if (!team) {
    throw new AppError('Team not found', 404, 'TEAM_NOT_FOUND');
  }

  await verifyActiveUser(userId, 'Employee');

  if (team.members.some((m) => m.toString() === userId)) {
    throw new AppError('Employee is already a member of this team', 409, 'DUPLICATE_MEMBER');
  }

  await Team.updateMany(
    { _id: { $ne: team._id }, members: userId },
    { $pull: { members: userId } }
  );

  team.members.push(userId);
  await team.save();

  await User.updateOne(
    { _id: userId },
    { $set: { team: team._id, department: team.department } }
  );

  await Activity.record({
    userId: actorId,
    entityType: 'team',
    entityId: team._id,
    action: 'TEAM_MEMBER_ADDED',
    description: `Added member to team "${team.name}"`,
    metadata: { teamName: team.name, memberId: userId },
  });

  return populateTeam(team);
}

async function removeTeamMember(teamId, actorId, userId) {
  const team = await Team.findById(teamId);
  if (!team) {
    throw new AppError('Team not found', 404, 'TEAM_NOT_FOUND');
  }

  const isMember = team.members.some((m) => m.toString() === userId);
  if (!isMember) {
    throw new AppError('Employee is not a member of this team', 404, 'MEMBER_NOT_FOUND');
  }

  team.members = team.members.filter((m) => m.toString() !== userId);
  if (team.lead && team.lead.toString() === userId) {
    team.lead = null;
  }

  await team.save();
  await User.updateOne({ _id: userId, team: team._id }, { $set: { team: null } });

  await Activity.record({
    userId: actorId,
    entityType: 'team',
    entityId: team._id,
    action: 'TEAM_MEMBER_REMOVED',
    description: `Removed member from team "${team.name}"`,
    metadata: { teamName: team.name, memberId: userId },
  });

  return populateTeam(team);
}

module.exports = {
  listTeams,
  getTeamById,
  createTeam,
  updateTeam,
  addTeamMember,
  removeTeamMember,
};
