const mongoose = require('mongoose');
const { Project, PROJECT_STATUSES } = require('../models/Project.model');
const { Task, TASK_STATUSES, TASK_PRIORITIES } = require('../models/Task.model');
const { Issue, ISSUE_SEVERITIES, ISSUE_STATUSES } = require('../models/Issue.model');
const { Activity } = require('../models/Activity.model');
const { Department } = require('../models/Department.model');
const { Notification } = require('../models/Notification.model');
const { TimeEntry } = require('../models/TimeEntry.model');
const { Timesheet } = require('../models/Timesheet.model');
const { Milestone } = require('../models/Milestone.model');
const { ProjectRisk } = require('../models/ProjectRisk.model');
const User = require('../models/User.model');
const { getWeekBoundsUtc } = require('./timesheet.service');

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

async function getManagerDashboard() {
  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const milestoneWindowEnd = new Date(startOfToday.getTime() + 14 * MS_PER_DAY);

  const [
    employeeSummary,
    projectCounts,
    taskCounts,
    criticalIssueCount,
    projectHealth,
    departmentWorkload,
    employeeWorkload,
    recentActivity,
    timesheetMetricsAgg,
    teamWorkingHoursSummary,
    upcomingMilestones,
    overdueMilestonesCount,
    openCriticalRisksCount,
    unresolvedBlockersCount,
  ] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: null,
          totalEmployees: { $sum: 1 },
          activeEmployees: {
            $sum: { $cond: [{ $eq: ['$employmentStatus', 'active'] }, 1, 0] },
          },
        },
      },
    ]),
    Project.aggregate([
      {
        $group: {
          _id: null,
          totalProjects: { $sum: 1 },
          activeProjects: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
          },
        },
      },
    ]),
    Task.aggregate([
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] },
          },
          overdueTasks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', 'done'] },
                    { $ne: ['$dueDate', null] },
                    { $lt: ['$dueDate', startOfToday] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Issue.countDocuments({
      severity: 'critical',
      status: { $in: ['open', 'in-progress'] },
    }),
    Project.aggregate([
      { $sort: { updatedAt: -1 } },
      { $limit: 12 },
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
                overdueTasks: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'done'] },
                          { $ne: ['$dueDate', null] },
                          { $lt: ['$dueDate', startOfToday] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          as: 'taskSummary',
        },
      },
      {
        $lookup: {
          from: Issue.collection.name,
          localField: '_id',
          foreignField: 'project',
          pipeline: [
            {
              $match: {
                severity: 'critical',
                status: { $in: ['open', 'in-progress'] },
              },
            },
            { $count: 'count' },
          ],
          as: 'criticalSummary',
        },
      },
      {
        $addFields: {
          tSum: { $arrayElemAt: ['$taskSummary', 0] },
          cSum: { $arrayElemAt: ['$criticalSummary', 0] },
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          name: 1,
          status: 1,
          totalTasks: { $ifNull: ['$tSum.totalTasks', 0] },
          completedTasks: { $ifNull: ['$tSum.completedTasks', 0] },
          overdueTasks: { $ifNull: ['$tSum.overdueTasks', 0] },
          openCriticalIssues: { $ifNull: ['$cSum.count', 0] },
          progressPercentage: {
            $cond: [
              { $eq: [{ $ifNull: ['$tSum.totalTasks', 0] }, 0] },
              0,
              {
                $round: [
                  {
                    $multiply: [
                      {
                        $divide: [
                          { $ifNull: ['$tSum.completedTasks', 0] },
                          '$tSum.totalTasks',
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
          healthStatus: {
            $cond: [
              { $eq: ['$status', 'completed'] },
              'completed',
              {
                $cond: [
                  {
                    $or: [
                      { $gt: [{ $ifNull: ['$tSum.overdueTasks', 0] }, 0] },
                      { $gt: [{ $ifNull: ['$cSum.count', 0] }, 0] },
                    ],
                  },
                  'at-risk',
                  'on-track',
                ],
              },
            ],
          },
        },
      },
    ]),
    Department.aggregate([
      { $match: { status: 'active' } },
      { $sort: { name: 1 } },
      {
        $lookup: {
          from: User.collection.name,
          localField: '_id',
          foreignField: 'department',
          pipeline: [{ $project: { _id: 1 } }],
          as: 'deptUsers',
        },
      },
      {
        $lookup: {
          from: Task.collection.name,
          let: { userIds: '$deptUsers._id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $in: ['$assignee', '$$userIds'] },
                    { $ne: ['$status', 'done'] },
                  ],
                },
              },
            },
            { $count: 'openTasks' },
          ],
          as: 'deptTasks',
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          name: 1,
          employeeCount: { $size: '$deptUsers' },
          openTasksCount: {
            $ifNull: [{ $arrayElemAt: ['$deptTasks.openTasks', 0] }, 0],
          },
        },
      },
    ]),
    User.aggregate([
      { $match: { employmentStatus: { $ne: 'inactive' } } },
      {
        $lookup: {
          from: Task.collection.name,
          localField: '_id',
          foreignField: 'assignee',
          pipeline: [
            {
              $group: {
                _id: null,
                openTasks: {
                  $sum: { $cond: [{ $ne: ['$status', 'done'] }, 1, 0] },
                },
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
        $lookup: {
          from: Issue.collection.name,
          localField: '_id',
          foreignField: 'assignee',
          pipeline: [
            { $match: { status: { $in: ['open', 'in-progress'] } } },
            { $count: 'openIssues' },
          ],
          as: 'issueSummary',
        },
      },
      {
        $addFields: {
          tSum: { $arrayElemAt: ['$taskSummary', 0] },
          iSum: { $arrayElemAt: ['$issueSummary', 0] },
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          employeeId: 1,
          name: 1,
          designation: 1,
          role: 1,
          openTasks: { $ifNull: ['$tSum.openTasks', 0] },
          completedTasks: { $ifNull: ['$tSum.completedTasks', 0] },
          openIssues: { $ifNull: ['$iSum.openIssues', 0] },
        },
      },
      { $sort: { openTasks: -1, name: 1 } },
      { $limit: 8 },
    ]),
    Activity.aggregate([
      { $sort: { createdAt: -1 } },
      { $limit: 15 },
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
    ]),
    Timesheet.aggregate([
      {
        $group: {
          _id: null,
          pendingTimesheetApprovals: {
            $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] },
          },
          approvedMinutes: {
            $sum: { $cond: [{ $eq: ['$status', 'approved'] }, '$totalMinutes', 0] },
          },
        },
      },
    ]),
    Timesheet.aggregate([
      { $match: { status: 'approved' } },
      {
        $group: {
          _id: '$employee',
          approvedMinutes: { $sum: '$totalMinutes' },
          timesheetCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: User.collection.name,
          localField: '_id',
          foreignField: '_id',
          pipeline: [{ $project: { name: 1, employeeId: 1, designation: 1 } }],
          as: 'emp',
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: '$_id' },
          name: { $ifNull: [{ $arrayElemAt: ['$emp.name', 0] }, 'Employee'] },
          employeeId: { $ifNull: [{ $arrayElemAt: ['$emp.employeeId', 0] }, ''] },
          approvedHours: { $round: [{ $divide: ['$approvedMinutes', 60] }, 2] },
          timesheetCount: 1,
        },
      },
      { $sort: { approvedHours: -1 } },
      { $limit: 8 },
    ]),
    Milestone.find({
      status: { $ne: 'completed' },
      dueDate: { $gte: startOfToday, $lte: milestoneWindowEnd },
    })
      .sort({ dueDate: 1 })
      .limit(6)
      .populate('project', 'name')
      .select('name dueDate status project'),
    Milestone.countDocuments({
      status: { $ne: 'completed' },
      dueDate: { $lt: startOfToday },
    }),
    ProjectRisk.countDocuments({
      severity: 'critical',
      status: { $in: ['open', 'investigating', 'mitigating'] },
    }),
    ProjectRisk.countDocuments({
      type: 'blocker',
      status: { $in: ['open', 'investigating', 'mitigating'] },
    }),
  ]);

  const empStats = employeeSummary[0] || {};
  const projStats = projectCounts[0] || {};
  const tStats = taskCounts[0] || {};
  const tsStats = timesheetMetricsAgg[0] || {};
  const projectsAtRisk = projectHealth.filter((p) => p.healthStatus === 'at-risk');

  return {
    metrics: {
      totalEmployees: empStats.totalEmployees || 0,
      activeEmployees: empStats.activeEmployees || 0,
      totalProjects: projStats.totalProjects || 0,
      activeProjects: projStats.activeProjects || 0,
      projectsAtRisk: projectsAtRisk.length,
      completedTasks: tStats.completedTasks || 0,
      overdueTasks: tStats.overdueTasks || 0,
      openCriticalIssues: criticalIssueCount || 0,
      pendingTimesheetApprovals: tsStats.pendingTimesheetApprovals || 0,
      totalApprovedHours: Number(((tsStats.approvedMinutes || 0) / 60).toFixed(2)),
      upcomingMilestonesCount: upcomingMilestones.length,
      overdueMilestonesCount: overdueMilestonesCount || 0,
      openCriticalRisks: openCriticalRisksCount || 0,
      unresolvedBlockers: unresolvedBlockersCount || 0,
    },
    departmentWorkload,
    employeeWorkload,
    teamWorkingHoursSummary,
    upcomingMilestones,
    projectHealth,
    recentActivity,
  };
}

async function getEmployeeDashboard(userId) {
  const userObjectId = toObjectId(userId);
  const projectIds = await getAccessibleProjectIds(userId);

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const tomorrowUtc = new Date(startOfToday.getTime() + MS_PER_DAY);
  const dueSoonEnd = new Date(startOfToday.getTime() + 7 * MS_PER_DAY);
  const { weekStartDate, weekEndDate } = getWeekBoundsUtc(now);

  const taskProjection = {
    _id: 0,
    id: { $toString: '$_id' },
    title: 1,
    status: 1,
    priority: 1,
    dueDate: 1,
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
  };

  const [
    taskFacet,
    myActiveProjects,
    myRecentActivity,
    unreadNotificationsCount,
    hoursFacet,
    currentWeekSheet,
    assignedMilestones,
    personalOpenBlockers,
  ] = await Promise.all([
    Task.aggregate([
      {
        $match: {
          assignee: userObjectId,
          status: { $ne: 'done' },
        },
      },
      {
        $facet: {
          myAssignedTasks: [
            { $sort: { dueDate: 1, createdAt: -1 } },
            { $limit: 10 },
            buildProjectLookupStage(),
            { $project: taskProjection },
          ],
          tasksDueSoon: [
            {
              $match: {
                dueDate: { $gte: startOfToday, $lte: dueSoonEnd },
              },
            },
            { $sort: { dueDate: 1 } },
            { $limit: 10 },
            buildProjectLookupStage(),
            { $project: taskProjection },
          ],
          overdueTasks: [
            {
              $match: {
                dueDate: { $ne: null, $lt: startOfToday },
              },
            },
            { $sort: { dueDate: 1 } },
            { $limit: 10 },
            buildProjectLookupStage(),
            { $project: taskProjection },
          ],
        },
      },
    ]),
    Project.find({
      $or: [{ owner: userObjectId }, { members: userObjectId }],
      status: { $in: ['planning', 'active'] },
    })
      .select('name status dueDate')
      .sort({ updatedAt: -1 })
      .limit(8),
    getRecentActivity(userId, 12),
    Notification.countDocuments({ recipient: userObjectId, isRead: false }),
    TimeEntry.aggregate([
      {
        $match: {
          employee: userObjectId,
          status: { $ne: 'running' },
          date: { $gte: weekStartDate, $lte: weekEndDate },
        },
      },
      {
        $group: {
          _id: null,
          weeklyMinutes: { $sum: '$durationMinutes' },
          todayMinutes: {
            $sum: {
              $cond: [
                {
                  $and: [{ $gte: ['$date', startOfToday] }, { $lt: ['$date', tomorrowUtc] }],
                },
                '$durationMinutes',
                0,
              ],
            },
          },
        },
      },
    ]),
    Timesheet.findOne({ employee: userObjectId, weekStartDate }).select('status totalMinutes'),
    Milestone.find({
      project: { $in: projectIds },
      owner: userObjectId,
      status: { $ne: 'completed' },
    })
      .sort({ dueDate: 1 })
      .limit(5)
      .populate('project', 'name')
      .select('name dueDate status project'),
    ProjectRisk.find({
      project: { $in: projectIds },
      type: 'blocker',
      status: { $in: ['open', 'investigating', 'mitigating'] },
      $or: [{ owner: userObjectId }, { reportedBy: userObjectId }],
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('project', 'name')
      .select('title severity status dueDate project'),
  ]);

  const facet = taskFacet[0] || {};
  const overdue = facet.overdueTasks || [];
  const dueSoon = facet.tasksDueSoon || [];
  const logged = hoursFacet[0] || {};
  const todayLoggedHours = Number(((logged.todayMinutes || 0) / 60).toFixed(2));
  const weeklyLoggedHours = Number(((logged.weeklyMinutes || 0) / 60).toFixed(2));

  return {
    metrics: {
      assignedTasksCount: (facet.myAssignedTasks || []).length,
      dueSoonCount: dueSoon.length,
      overdueCount: overdue.length,
      activeProjectsCount: myActiveProjects.length,
      unreadNotificationsCount,
      todayLoggedHours,
      weeklyLoggedHours,
      myLoggedHours: weeklyLoggedHours,
      timesheetSubmissionStatus: currentWeekSheet?.status || 'draft',
      assignedMilestonesCount: assignedMilestones.length,
      openBlockersCount: personalOpenBlockers.length,
    },
    myAssignedTasks: facet.myAssignedTasks || [],
    tasksDueSoon: dueSoon,
    overdueTasks: overdue,
    myUpcomingDeadlines: [...overdue, ...dueSoon].slice(0, 8),
    assignedMilestones,
    personalOpenBlockers,
    myActiveProjects,
    myRecentActivity,
  };
}

module.exports = {
  getOverviewStats,
  getProjectStats,
  getTaskStats,
  getIssueStats,
  getRecentActivity,
  getManagerDashboard,
  getEmployeeDashboard,
};
