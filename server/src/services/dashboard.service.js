const mongoose = require('mongoose');
const { Project, PROJECT_STATUSES } = require('../models/Project.model');
const { Task, TASK_STATUSES, TASK_PRIORITIES } = require('../models/Task.model');
const { Issue, ISSUE_SEVERITIES, ISSUE_STATUSES } = require('../models/Issue.model');
const { Activity } = require('../models/Activity.model');
const User = require('../models/User.model');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toObjectId(id) {
  return new mongoose.Types.ObjectId(id);
}

function buildCountMap(rows, allowedKeys) {
  const counts = {};
  for (const key of allowedKeys) {
    counts[key] = 0;
  }
  for (const row of rows || []) {
    if (row._id && Object.prototype.hasOwnProperty.call(counts, row._id)) {
      counts[row._id] = row.count;
    }
  }
  return counts;
}

async function getAccessibleProjectIds(userId) {
  const userObjectId = toObjectId(userId);
  const projects = await Project.find({
    $or: [{ owner: userObjectId }, { members: userObjectId }],
  })
    .select('_id')
    .lean();

  return projects.map((project) => project._id);
}

function buildProjectLookupStage() {
  return {
    $lookup: {
      from: Project.collection.name,
      localField: 'project',
      foreignField: '_id',
      pipeline: [{ $project: { _id: 1, name: 1 } }],
      as: 'projectDoc',
    },
  };
}

function buildUserLookupStage(localField, asField) {
  return {
    $lookup: {
      from: User.collection.name,
      localField,
      foreignField: '_id',
      pipeline: [{ $project: { _id: 1, name: 1, email: 1 } }],
      as: asField,
    },
  };
}

async function getOverviewStats(userId) {
  const userObjectId = toObjectId(userId);
  const projectIds = await getAccessibleProjectIds(userId);

  if (projectIds.length === 0) {
    return {
      totalProjects: 0,
      activeProjects: 0,
      completedProjects: 0,
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      totalIssues: 0,
      openIssues: 0,
      criticalIssues: 0,
      taskCompletionPercentage: 0,
    };
  }

  const [projectAgg, taskAgg, issueAgg] = await Promise.all([
    Project.aggregate([
      { $match: { $or: [{ owner: userObjectId }, { members: userObjectId }] } },
      {
        $group: {
          _id: null,
          totalProjects: { $sum: 1 },
          activeProjects: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
          },
          completedProjects: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
        },
      },
    ]),
    Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] },
          },
          inProgressTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'in-progress'] }, 1, 0] },
          },
          pendingTasks: {
            $sum: { $cond: [{ $ne: ['$status', 'done'] }, 1, 0] },
          },
        },
      },
    ]),
    Issue.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: null,
          totalIssues: { $sum: 1 },
          openIssues: {
            $sum: {
              $cond: [{ $in: ['$status', ['open', 'in-progress']] }, 1, 0],
            },
          },
          criticalIssues: {
            $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const projectTotals = projectAgg[0] || {};
  const taskTotals = taskAgg[0] || {};
  const issueTotals = issueAgg[0] || {};

  const totalTasks = taskTotals.totalTasks || 0;
  const completedTasks = taskTotals.completedTasks || 0;
  const taskCompletionPercentage =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return {
    totalProjects: projectTotals.totalProjects || 0,
    activeProjects: projectTotals.activeProjects || 0,
    completedProjects: projectTotals.completedProjects || 0,
    totalTasks,
    completedTasks,
    pendingTasks: taskTotals.pendingTasks || 0,
    inProgressTasks: taskTotals.inProgressTasks || 0,
    totalIssues: issueTotals.totalIssues || 0,
    openIssues: issueTotals.openIssues || 0,
    criticalIssues: issueTotals.criticalIssues || 0,
    taskCompletionPercentage,
  };
}

async function getProjectStats(userId) {
  const userObjectId = toObjectId(userId);

  const [facetResult] = await Project.aggregate([
    { $match: { $or: [{ owner: userObjectId }, { members: userObjectId }] } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        projects: [
          { $sort: { updatedAt: -1 } },
          {
            $lookup: {
              from: Task.collection.name,
              localField: '_id',
              foreignField: 'project',
              pipeline: [
                {
                  $group: {
                    _id: null,
                    totalTasks: { $sum: 1 },
                    completedTasks: {
                      $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] },
                    },
                  },
                },
              ],
              as: 'taskSummary',
            },
          },
          {
            $addFields: {
              summary: { $arrayElemAt: ['$taskSummary', 0] },
            },
          },
          {
            $project: {
              _id: 0,
              id: { $toString: '$_id' },
              name: 1,
              status: 1,
              totalTasks: { $ifNull: ['$summary.totalTasks', 0] },
              completedTasks: { $ifNull: ['$summary.completedTasks', 0] },
              pendingTasks: {
                $subtract: [
                  { $ifNull: ['$summary.totalTasks', 0] },
                  { $ifNull: ['$summary.completedTasks', 0] },
                ],
              },
              progressPercentage: {
                $cond: [
                  { $eq: [{ $ifNull: ['$summary.totalTasks', 0] }, 0] },
                  0,
                  {
                    $round: [
                      {
                        $multiply: [
                          {
                            $divide: [
                              { $ifNull: ['$summary.completedTasks', 0] },
                              '$summary.totalTasks',
                            ],
                          },
                          100,
                        ],
                      },
                      0,
                    ],
                  },
                ],
              },
            },
          },
        ],
      },
    },
  ]);

  return {
    projectsByStatus: buildCountMap(facetResult?.byStatus, PROJECT_STATUSES),
    projects: facetResult?.projects || [],
  };
}

async function getTaskStats(userId) {
  const userObjectId = toObjectId(userId);
  const projectIds = await getAccessibleProjectIds(userId);

  if (projectIds.length === 0) {
    return {
      tasksByStatus: buildCountMap([], TASK_STATUSES),
      tasksByPriority: buildCountMap([], TASK_PRIORITIES),
      overdueTasks: [],
      dueSoonTasks: [],
      assignedToMe: [],
      recentlyCompleted: [],
    };
  }

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const dueSoonEnd = new Date(startOfToday.getTime() + 7 * MS_PER_DAY);

  const taskSummaryProjection = {
    _id: 0,
    id: { $toString: '$_id' },
    title: 1,
    status: 1,
    priority: 1,
    dueDate: 1,
    updatedAt: 1,
    project: {
      $let: {
        vars: { proj: { $arrayElemAt: ['$projectDoc', 0] } },
        in: {
          $cond: [
            { $ifNull: ['$$proj', false] },
            { id: { $toString: '$$proj._id' }, name: '$$proj.name' },
            null,
          ],
        },
      },
    },
    assignee: {
      $let: {
        vars: { user: { $arrayElemAt: ['$assigneeDoc', 0] } },
        in: {
          $cond: [
            { $ifNull: ['$$user', false] },
            {
              id: { $toString: '$$user._id' },
              name: '$$user.name',
              email: '$$user.email',
            },
            null,
          ],
        },
      },
    },
  };

  const [facetResult] = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        overdueTasks: [
          {
            $match: {
              status: { $ne: 'done' },
              dueDate: { $ne: null, $lt: startOfToday },
            },
          },
          { $sort: { dueDate: 1 } },
          { $limit: 10 },
          buildProjectLookupStage(),
          buildUserLookupStage('assignee', 'assigneeDoc'),
          { $project: taskSummaryProjection },
        ],
        dueSoonTasks: [
          {
            $match: {
              status: { $ne: 'done' },
              dueDate: { $gte: startOfToday, $lte: dueSoonEnd },
            },
          },
          { $sort: { dueDate: 1 } },
          { $limit: 10 },
          buildProjectLookupStage(),
          buildUserLookupStage('assignee', 'assigneeDoc'),
          { $project: taskSummaryProjection },
        ],
        assignedToMe: [
          {
            $match: {
              assignee: userObjectId,
              status: { $ne: 'done' },
            },
          },
          { $sort: { dueDate: 1, createdAt: -1 } },
          { $limit: 10 },
          buildProjectLookupStage(),
          buildUserLookupStage('assignee', 'assigneeDoc'),
          { $project: taskSummaryProjection },
        ],
        recentlyCompleted: [
          { $match: { status: 'done' } },
          { $sort: { updatedAt: -1 } },
          { $limit: 5 },
          buildProjectLookupStage(),
          buildUserLookupStage('assignee', 'assigneeDoc'),
          { $project: taskSummaryProjection },
        ],
      },
    },
  ]);

  return {
    tasksByStatus: buildCountMap(facetResult?.byStatus, TASK_STATUSES),
    tasksByPriority: buildCountMap(facetResult?.byPriority, TASK_PRIORITIES),
    overdueTasks: facetResult?.overdueTasks || [],
    dueSoonTasks: facetResult?.dueSoonTasks || [],
    assignedToMe: facetResult?.assignedToMe || [],
    recentlyCompleted: facetResult?.recentlyCompleted || [],
  };
}

async function getIssueStats(userId) {
  const projectIds = await getAccessibleProjectIds(userId);

  if (projectIds.length === 0) {
    return {
      issuesBySeverity: buildCountMap([], ISSUE_SEVERITIES),
      issuesByStatus: buildCountMap([], ISSUE_STATUSES),
      resolutionSummary: { resolved: 0, unresolved: 0 },
      criticalAndHighIssues: [],
      recentlyReported: [],
    };
  }

  const issueSummaryProjection = {
    _id: 0,
    id: { $toString: '$_id' },
    title: 1,
    type: 1,
    severity: 1,
    status: 1,
    createdAt: 1,
    project: {
      $let: {
        vars: { proj: { $arrayElemAt: ['$projectDoc', 0] } },
        in: {
          $cond: [
            { $ifNull: ['$$proj', false] },
            { id: { $toString: '$$proj._id' }, name: '$$proj.name' },
            null,
          ],
        },
      },
    },
    reporter: {
      $let: {
        vars: { user: { $arrayElemAt: ['$reporterDoc', 0] } },
        in: {
          $cond: [
            { $ifNull: ['$$user', false] },
            {
              id: { $toString: '$$user._id' },
              name: '$$user.name',
              email: '$$user.email',
            },
            null,
          ],
        },
      },
    },
  };

  const [facetResult] = await Issue.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $facet: {
        bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        resolution: [
          {
            $group: {
              _id: null,
              resolved: {
                $sum: {
                  $cond: [{ $in: ['$status', ['resolved', 'closed']] }, 1, 0],
                },
              },
              unresolved: {
                $sum: {
                  $cond: [{ $in: ['$status', ['open', 'in-progress']] }, 1, 0],
                },
              },
            },
          },
        ],
        criticalAndHighIssues: [
          {
            $match: {
              severity: { $in: ['critical', 'high'] },
              status: { $in: ['open', 'in-progress'] },
            },
          },
          {
            $addFields: {
              severityRank: {
                $cond: [{ $eq: ['$severity', 'critical'] }, 0, 1],
              },
            },
          },
          { $sort: { severityRank: 1, createdAt: -1 } },
          { $limit: 10 },
          buildProjectLookupStage(),
          buildUserLookupStage('reporter', 'reporterDoc'),
          { $project: issueSummaryProjection },
        ],
        recentlyReported: [
          { $sort: { createdAt: -1 } },
          { $limit: 5 },
          buildProjectLookupStage(),
          buildUserLookupStage('reporter', 'reporterDoc'),
          { $project: issueSummaryProjection },
        ],
      },
    },
  ]);

  const resolutionRow = facetResult?.resolution?.[0] || {};

  return {
    issuesBySeverity: buildCountMap(facetResult?.bySeverity, ISSUE_SEVERITIES),
    issuesByStatus: buildCountMap(facetResult?.byStatus, ISSUE_STATUSES),
    resolutionSummary: {
      resolved: resolutionRow.resolved || 0,
      unresolved: resolutionRow.unresolved || 0,
    },
    criticalAndHighIssues: facetResult?.criticalAndHighIssues || [],
    recentlyReported: facetResult?.recentlyReported || [],
  };
}

async function getRecentActivity(userId, limit = 15) {
  const projectIds = await getAccessibleProjectIds(userId);

  if (projectIds.length === 0) {
    return [];
  }

  return Activity.aggregate([
    { $match: { project: { $in: projectIds } } },
    { $sort: { createdAt: -1 } },
    { $limit: limit },
    buildProjectLookupStage(),
    buildUserLookupStage('user', 'userDoc'),
    {
      $project: {
        _id: 0,
        id: { $toString: '$_id' },
        entityType: 1,
        entityId: { $toString: '$entityId' },
        action: 1,
        description: 1,
        createdAt: 1,
        project: {
          $let: {
            vars: { proj: { $arrayElemAt: ['$projectDoc', 0] } },
            in: {
              $cond: [
                { $ifNull: ['$$proj', false] },
                { id: { $toString: '$$proj._id' }, name: '$$proj.name' },
                null,
              ],
            },
          },
        },
        user: {
          $let: {
            vars: { actor: { $arrayElemAt: ['$userDoc', 0] } },
            in: {
              $cond: [
                { $ifNull: ['$$actor', false] },
                {
                  id: { $toString: '$$actor._id' },
                  name: '$$actor.name',
                  email: '$$actor.email',
                },
                null,
              ],
            },
          },
        },
      },
    },
  ]);
}

module.exports = {
  getOverviewStats,
  getProjectStats,
  getTaskStats,
  getIssueStats,
  getRecentActivity,
};
