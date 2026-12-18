const mongoose = require('mongoose');
const { TimeEntry } = require('../models/TimeEntry.model');
const { Timesheet } = require('../models/Timesheet.model');
const { Task } = require('../models/Task.model');
const { Activity } = require('../models/Activity.model');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const { SAFE_USER_FIELDS, getAuthorizedProject } = require('./project.service');
const { createNotification } = require('./notification.service');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUtcDateOnly(input) {
  const source = input ? new Date(input) : new Date();
  if (Number.isNaN(source.getTime())) {
    throw new AppError('Invalid date provided', 400, 'INVALID_DATE');
  }
  return new Date(Date.UTC(source.getUTCFullYear(), source.getUTCMonth(), source.getUTCDate()));
}

function getWeekBoundsUtc(input) {
  const anchor = toUtcDateOnly(input);
  const utcDay = anchor.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const weekStartDate = new Date(anchor.getTime() + diffToMonday * MS_PER_DAY);
  const weekEndDate = new Date(weekStartDate.getTime() + 7 * MS_PER_DAY - 1);
  return { weekStartDate, weekEndDate };
}

async function validateProjectAndTaskAccess(projectId, taskId, userId) {
  const project = await getAuthorizedProject(projectId, userId);

  if (taskId) {
    const task = await Task.findById(taskId);
    if (!task) {
      throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
    }
    if (task.project.toString() !== project._id.toString()) {
      throw new AppError('Selected task does not belong to this project', 400, 'TASK_PROJECT_MISMATCH');
    }
  }

  return project;
}

async function checkTimeOverlap(employeeId, startTime, endTime, excludeEntryId = null) {
  if (!startTime || !endTime) return;

  const filter = {
    employee: employeeId,
    startTime: { $ne: null, $lt: endTime },
    endTime: { $ne: null, $gt: startTime },
  };
  if (excludeEntryId) {
    filter._id = { $ne: excludeEntryId };
  }

  const overlapping = await TimeEntry.findOne(filter);
  if (overlapping) {
    throw new AppError(
      'Time entry overlaps with an existing logged entry',
      409,
      'OVERLAPPING_TIME_ENTRY'
    );
  }
}

async function checkDailyCapacity(employeeId, dateOnly, addedMinutes, excludeEntryId = null) {
  const nextDay = new Date(dateOnly.getTime() + MS_PER_DAY);
  const match = {
    employee: new mongoose.Types.ObjectId(employeeId),
    date: { $gte: dateOnly, $lt: nextDay },
    status: { $ne: 'running' },
  };
  if (excludeEntryId) {
    match._id = { $ne: new mongoose.Types.ObjectId(excludeEntryId) };
  }

  const agg = await TimeEntry.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: '$durationMinutes' } } },
  ]);

  const existingMinutes = agg[0]?.total || 0;
  if (existingMinutes + addedMinutes > 1440) {
    throw new AppError(
      'Total logged time for a single day cannot exceed 24 hours (1440 minutes)',
      400,
      'DAILY_HOURS_EXCEEDED'
    );
  }
}

async function recalculateTimesheet(timesheetId) {
  const entries = await TimeEntry.find({ timesheet: timesheetId }).sort({ date: 1, createdAt: 1 });
  const totalMinutes = entries
    .filter((entry) => entry.status !== 'running')
    .reduce((sum, entry) => sum + (entry.durationMinutes || 0), 0);

  const timesheet = await Timesheet.findByIdAndUpdate(
    timesheetId,
    {
      $set: {
        entries: entries.map((e) => e._id),
        totalMinutes,
      },
    },
    { new: true }
  );

  return timesheet;
}

async function findOrCreateEditableTimesheet(employeeId, targetDate) {
  const { weekStartDate, weekEndDate } = getWeekBoundsUtc(targetDate);
  let timesheet = await Timesheet.findOne({ employee: employeeId, weekStartDate });

  if (!timesheet) {
    timesheet = await Timesheet.create({
      employee: employeeId,
      weekStartDate,
      weekEndDate,
      entries: [],
      totalMinutes: 0,
      status: 'draft',
    });
    return timesheet;
  }

  if (timesheet.status === 'approved') {
    throw new AppError('Approved timesheets cannot be modified', 400, 'TIMESHEET_LOCKED');
  }

  if (timesheet.status === 'submitted') {
    throw new AppError(
      'Submitted timesheet is pending review and cannot be edited',
      400,
      'TIMESHEET_LOCKED'
    );
  }

  if (timesheet.status === 'rejected') {
    timesheet.status = 'draft';
    timesheet.reviewComment = '';
    await timesheet.save();
    await TimeEntry.updateMany(
      { timesheet: timesheet._id, status: 'rejected' },
      { $set: { status: 'draft' } }
    );
  }

  return timesheet;
}

async function populateTimesheet(timesheet) {
  if (!timesheet) return null;
  return timesheet.populate([
    { path: 'employee', select: `${SAFE_USER_FIELDS} department team` },
    { path: 'reviewedBy', select: SAFE_USER_FIELDS },
    {
      path: 'entries',
      options: { sort: { date: -1, createdAt: -1 } },
      populate: [
        { path: 'project', select: 'name status' },
        { path: 'task', select: 'title status priority' },
      ],
    },
  ]);
}

async function populateTimeEntry(entry) {
  return entry.populate([
    { path: 'project', select: 'name status' },
    { path: 'task', select: 'title status priority' },
  ]);
}

function buildDailyTotals(entries = []) {
  const totalsByDay = {};
  for (const entry of entries) {
    if (entry.status === 'running') continue;
    const key = new Date(entry.date).toISOString().slice(0, 10);
    totalsByDay[key] = (totalsByDay[key] || 0) + (entry.durationMinutes || 0);
  }
  return totalsByDay;
}

async function getMyTimesheet(employeeId, { weekStart } = {}) {
  const { weekStartDate, weekEndDate } = getWeekBoundsUtc(weekStart || new Date());
  const todayUtc = toUtcDateOnly(new Date());
  const tomorrowUtc = new Date(todayUtc.getTime() + MS_PER_DAY);

  const [existingTimesheet, runningEntry, todayAgg, history] = await Promise.all([
    Timesheet.findOne({ employee: employeeId, weekStartDate }),
    TimeEntry.findOne({ employee: employeeId, status: 'running' })
      .populate('project', 'name status')
      .populate('task', 'title status priority'),
    TimeEntry.aggregate([
      {
        $match: {
          employee: new mongoose.Types.ObjectId(employeeId),
          date: { $gte: todayUtc, $lt: tomorrowUtc },
          status: { $ne: 'running' },
        },
      },
      { $group: { _id: null, total: { $sum: '$durationMinutes' } } },
    ]),
    Timesheet.find({ employee: employeeId })
      .sort({ weekStartDate: -1 })
      .limit(8)
      .select('weekStartDate weekEndDate totalMinutes status submittedAt reviewedAt reviewComment'),
  ]);

  let timesheetData;
  if (existingTimesheet) {
    await recalculateTimesheet(existingTimesheet._id);
    const refreshed = await Timesheet.findById(existingTimesheet._id);
    timesheetData = await populateTimesheet(refreshed);
  } else {
    timesheetData = {
      id: null,
      employee: employeeId,
      weekStartDate,
      weekEndDate,
      entries: [],
      totalMinutes: 0,
      status: 'draft',
      submittedAt: null,
      reviewedBy: null,
      reviewedAt: null,
      reviewComment: '',
    };
  }

  const entries = timesheetData.entries || [];
  const todayMinutes = todayAgg[0]?.total || 0;

  return {
    timesheet: timesheetData,
    dailyTotals: buildDailyTotals(entries),
    runningEntry: runningEntry || null,
    summary: {
      todayMinutes,
      todayHours: Number((todayMinutes / 60).toFixed(2)),
      weeklyMinutes: timesheetData.totalMinutes || 0,
      weeklyHours: Number(((timesheetData.totalMinutes || 0) / 60).toFixed(2)),
    },
    recentTimesheets: history,
  };
}

async function createTimeEntry(actorId, payload) {
  await validateProjectAndTaskAccess(payload.project, payload.task, actorId);

  if (payload.mode === 'timer') {
    const existingTimer = await TimeEntry.findOne({ employee: actorId, status: 'running' });
    if (existingTimer) {
      throw new AppError(
        'An active timer is already running. Stop it before starting a new one.',
        409,
        'TIMER_ALREADY_RUNNING'
      );
    }

    const startTime = new Date();
    const dateOnly = toUtcDateOnly(startTime);
    const timesheet = await findOrCreateEditableTimesheet(actorId, dateOnly);

    const entry = await TimeEntry.create({
      employee: actorId,
      project: payload.project,
      task: payload.task || null,
      timesheet: timesheet._id,
      description: payload.description,
      date: dateOnly,
      startTime,
      endTime: null,
      durationMinutes: 0,
      billable: payload.billable !== undefined ? payload.billable : true,
      status: 'running',
    });

    await recalculateTimesheet(timesheet._id);
    await Activity.record({
      userId: actorId,
      projectId: payload.project,
      entityType: 'timesheet',
      entityId: entry._id,
      action: 'TIMER_STARTED',
      description: `Started timer for "${entry.description}"`,
    });

    return populateTimeEntry(entry);
  }

  // Manual entry
  const startTime = payload.startTime ? new Date(payload.startTime) : null;
  const endTime = payload.endTime ? new Date(payload.endTime) : null;
  const dateOnly = toUtcDateOnly(payload.date || startTime || new Date());

  let computedDuration = payload.durationMinutes;
  if (startTime && endTime) {
    if (endTime <= startTime) {
      throw new AppError('End time must be after start time', 400, 'INVALID_TIME_RANGE');
    }
    computedDuration = Math.round((endTime.getTime() - startTime.getTime()) / 60000);
    if (computedDuration < 1 || computedDuration > 1440) {
      throw new AppError(
        'Time range duration must be between 1 and 1440 minutes',
        400,
        'INVALID_DURATION'
      );
    }
    await checkTimeOverlap(actorId, startTime, endTime);
  }

  await checkDailyCapacity(actorId, dateOnly, computedDuration);
  const timesheet = await findOrCreateEditableTimesheet(actorId, dateOnly);

  const entry = await TimeEntry.create({
    employee: actorId,
    project: payload.project,
    task: payload.task || null,
    timesheet: timesheet._id,
    description: payload.description,
    date: dateOnly,
    startTime,
    endTime,
    durationMinutes: computedDuration,
    billable: payload.billable !== undefined ? payload.billable : true,
    status: 'draft',
  });

  await recalculateTimesheet(timesheet._id);

  await Activity.record({
    userId: actorId,
    projectId: payload.project,
    entityType: 'timesheet',
    entityId: entry._id,
    action: 'TIME_ENTRY_CREATED',
    description: `Logged ${computedDuration}m on "${entry.description}"`,
    metadata: { durationMinutes: computedDuration, date: dateOnly.toISOString().slice(0, 10) },
  });

  return populateTimeEntry(entry);
}

async function updateTimeEntry(entryId, actorId, updates) {
  const entry = await TimeEntry.findById(entryId);
  if (!entry) {
    throw new AppError('Time entry not found', 404, 'TIME_ENTRY_NOT_FOUND');
  }

  if (entry.employee.toString() !== actorId) {
    throw new AppError('You can only modify your own time entries', 403, 'FORBIDDEN');
  }

  const currentTimesheet = await Timesheet.findById(entry.timesheet);
  if (!currentTimesheet) {
    throw new AppError('Parent timesheet not found', 404, 'TIMESHEET_NOT_FOUND');
  }

  if (currentTimesheet.status === 'approved' || currentTimesheet.status === 'submitted') {
    throw new AppError(
      `Cannot edit time entries in a ${currentTimesheet.status} timesheet`,
      400,
      'TIMESHEET_LOCKED'
    );
  }

  const nextProject = updates.project !== undefined ? updates.project : entry.project.toString();
  const nextTask =
    updates.task !== undefined ? updates.task : entry.task ? entry.task.toString() : null;

  await validateProjectAndTaskAccess(nextProject, nextTask, actorId);

  if (updates.stopTimer || entry.status === 'running') {
    const startTime = entry.startTime || new Date(Date.now() - 60000);
    const endTime = updates.endTime ? new Date(updates.endTime) : new Date();
    if (endTime <= startTime) {
      throw new AppError('End time must be after start time', 400, 'INVALID_TIME_RANGE');
    }

    const elapsedMinutes = Math.max(1, Math.round((endTime.getTime() - startTime.getTime()) / 60000));
    if (elapsedMinutes > 1440) {
      throw new AppError('Timer entry cannot exceed 24 hours', 400, 'INVALID_DURATION');
    }

    await checkTimeOverlap(actorId, startTime, endTime, entry._id);
    await checkDailyCapacity(actorId, entry.date, elapsedMinutes, entry._id);

    entry.endTime = endTime;
    entry.durationMinutes = elapsedMinutes;
    entry.status = 'draft';
    if (updates.description !== undefined) entry.description = updates.description;
    if (updates.project !== undefined) entry.project = nextProject;
    if (updates.task !== undefined) entry.task = nextTask;
    if (updates.billable !== undefined) entry.billable = updates.billable;

    await entry.save();
    await recalculateTimesheet(currentTimesheet._id);

    await Activity.record({
      userId: actorId,
      projectId: entry.project,
      entityType: 'timesheet',
      entityId: entry._id,
      action: 'TIMER_STOPPED',
      description: `Stopped timer (${elapsedMinutes}m) for "${entry.description}"`,
      metadata: { durationMinutes: elapsedMinutes },
    });

    return populateTimeEntry(entry);
  }

  const nextStart =
    updates.startTime !== undefined
      ? updates.startTime
        ? new Date(updates.startTime)
        : null
      : entry.startTime;
  const nextEnd =
    updates.endTime !== undefined
      ? updates.endTime
        ? new Date(updates.endTime)
        : null
      : entry.endTime;

  if ((nextStart && !nextEnd) || (!nextStart && nextEnd)) {
    throw new AppError('Both startTime and endTime must be set together', 400, 'INVALID_TIME_RANGE');
  }

  let nextDuration =
    updates.durationMinutes !== undefined ? updates.durationMinutes : entry.durationMinutes;

  if (nextStart && nextEnd) {
    if (nextEnd <= nextStart) {
      throw new AppError('End time must be after start time', 400, 'INVALID_TIME_RANGE');
    }
    const startOrEndChanged =
      updates.startTime !== undefined || updates.endTime !== undefined;
    if (startOrEndChanged) {
      nextDuration = Math.round((nextEnd.getTime() - nextStart.getTime()) / 60000);
      if (nextDuration < 1 || nextDuration > 1440) {
        throw new AppError(
          'Time range duration must be between 1 and 1440 minutes',
          400,
          'INVALID_DURATION'
        );
      }
      await checkTimeOverlap(actorId, nextStart, nextEnd, entry._id);
    }
  }

  const nextDate = updates.date !== undefined ? toUtcDateOnly(updates.date) : entry.date;
  await checkDailyCapacity(actorId, nextDate, nextDuration, entry._id);

  const targetTimesheet = await findOrCreateEditableTimesheet(actorId, nextDate);

  entry.project = nextProject;
  entry.task = nextTask;
  if (updates.description !== undefined) entry.description = updates.description;
  if (updates.billable !== undefined) entry.billable = updates.billable;
  entry.date = nextDate;
  entry.startTime = nextStart;
  entry.endTime = nextEnd;
  entry.durationMinutes = nextDuration;
  entry.timesheet = targetTimesheet._id;
  entry.status = 'draft';

  await entry.save();

  await recalculateTimesheet(targetTimesheet._id);
  if (targetTimesheet._id.toString() !== currentTimesheet._id.toString()) {
    await recalculateTimesheet(currentTimesheet._id);
  }

  return populateTimeEntry(entry);
}

async function deleteTimeEntry(entryId, actorId) {
  const entry = await TimeEntry.findById(entryId);
  if (!entry) {
    throw new AppError('Time entry not found', 404, 'TIME_ENTRY_NOT_FOUND');
  }

  if (entry.employee.toString() !== actorId) {
    throw new AppError('You can only delete your own time entries', 403, 'FORBIDDEN');
  }

  const timesheet = await Timesheet.findById(entry.timesheet);
  if (timesheet && (timesheet.status === 'approved' || timesheet.status === 'submitted')) {
    throw new AppError(
      `Cannot delete entries from a ${timesheet.status} timesheet`,
      400,
      'TIMESHEET_LOCKED'
    );
  }

  await entry.deleteOne();
  if (timesheet) {
    await recalculateTimesheet(timesheet._id);
  }

  await Activity.record({
    userId: actorId,
    projectId: entry.project,
    entityType: 'timesheet',
    entityId: entry._id,
    action: 'TIME_ENTRY_DELETED',
    description: `Deleted time entry "${entry.description}"`,
  });
}

async function submitTimesheet(actor, { weekStart } = {}) {
  const { weekStartDate } = getWeekBoundsUtc(weekStart || new Date());

  const timesheet = await Timesheet.findOne({ employee: actor.id, weekStartDate });
  if (!timesheet) {
    throw new AppError('No timesheet entries found for this week', 404, 'TIMESHEET_NOT_FOUND');
  }

  if (timesheet.status === 'approved') {
    throw new AppError('Approved timesheets cannot be resubmitted', 400, 'TIMESHEET_LOCKED');
  }
  if (timesheet.status === 'submitted') {
    throw new AppError('Timesheet is already submitted', 400, 'TIMESHEET_ALREADY_SUBMITTED');
  }

  const runningInWeek = await TimeEntry.exists({
    timesheet: timesheet._id,
    status: 'running',
  });
  if (runningInWeek) {
    throw new AppError(
      'Stop your active running timer before submitting this timesheet',
      400,
      'TIMER_STILL_RUNNING'
    );
  }

  await recalculateTimesheet(timesheet._id);
  const refreshed = await Timesheet.findById(timesheet._id);
  if (!refreshed.entries.length || refreshed.totalMinutes < 1) {
    throw new AppError(
      'Log at least one time entry before submitting your timesheet',
      400,
      'EMPTY_TIMESHEET'
    );
  }

  refreshed.status = 'submitted';
  refreshed.submittedAt = new Date();
  refreshed.reviewComment = '';
  refreshed.reviewedBy = null;
  refreshed.reviewedAt = null;
  await refreshed.save();

  await TimeEntry.updateMany({ timesheet: refreshed._id }, { $set: { status: 'submitted' } });

  const empDoc = await User.findById(actor.id).select('reportingManager name');
  const managerTargets = [];
  if (empDoc?.reportingManager) {
    managerTargets.push(empDoc.reportingManager);
  } else {
    const managers = await User.find({
      role: 'MANAGER',
      employmentStatus: { $ne: 'inactive' },
      _id: { $ne: actor.id },
    }).select('_id');
    managerTargets.push(...managers.map((m) => m._id));
  }

  await Promise.all(
    managerTargets.map((recipientId) =>
      createNotification({
        recipientId,
        actorId: actor.id,
        type: 'timesheet_submitted',
        title: 'Timesheet submitted for approval',
        message: `${actor.name} submitted ${(refreshed.totalMinutes / 60).toFixed(1)}h for week of ${weekStartDate
          .toISOString()
          .slice(0, 10)}.`,
        resourceType: 'timesheet',
        resourceId: refreshed._id,
        link: '/timesheets',
      })
    )
  );

  await Activity.record({
    userId: actor.id,
    entityType: 'timesheet',
    entityId: refreshed._id,
    action: 'TIMESHEET_SUBMITTED',
    description: `Submitted weekly timesheet (${(refreshed.totalMinutes / 60).toFixed(1)}h)`,
    metadata: { totalMinutes: refreshed.totalMinutes },
  });

  return populateTimesheet(refreshed);
}

async function listManagerTimesheets({
  status,
  employee,
  department,
  project,
  startDate,
  endDate,
  page = 1,
  limit = 20,
} = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (startDate || endDate) {
    filter.weekStartDate = {};
    if (startDate) filter.weekStartDate.$gte = toUtcDateOnly(startDate);
    if (endDate) filter.weekStartDate.$lte = toUtcDateOnly(endDate);
  }

  let employeeFilterIds = null;
  if (employee) {
    employeeFilterIds = [new mongoose.Types.ObjectId(employee)];
  }
  if (department) {
    const deptUsers = await User.find({ department }).select('_id').lean();
    const deptIds = deptUsers.map((u) => u._id);
    if (employeeFilterIds) {
      const targetStr = String(employeeFilterIds[0]);
      employeeFilterIds = deptIds.filter((id) => id.toString() === targetStr);
    } else {
      employeeFilterIds = deptIds;
    }
  }
  if (employeeFilterIds !== null) {
    filter.employee = { $in: employeeFilterIds };
  }

  if (project) {
    const matchingIds = await TimeEntry.distinct('timesheet', { project });
    filter._id = { $in: matchingIds };
  }

  const skip = (page - 1) * limit;

  const [timesheets, total, summaryAgg, teamSummary] = await Promise.all([
    Timesheet.find(filter)
      .sort({ submittedAt: -1, weekStartDate: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: 'employee',
        select: `${SAFE_USER_FIELDS} department team`,
        populate: { path: 'department', select: 'name' },
      })
      .populate('reviewedBy', SAFE_USER_FIELDS)
      .populate({
        path: 'entries',
        populate: [
          { path: 'project', select: 'name status' },
          { path: 'task', select: 'title status' },
        ],
      }),
    Timesheet.countDocuments(filter),
    Timesheet.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalMinutes: { $sum: '$totalMinutes' },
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
          employeeId: { $toString: '$_id' },
          approvedHours: { $round: [{ $divide: ['$approvedMinutes', 60] }, 2] },
          timesheetCount: 1,
          employee: { $arrayElemAt: ['$emp', 0] },
        },
      },
      { $sort: { approvedHours: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const statusMap = {};
  for (const row of summaryAgg) {
    statusMap[row._id] = { count: row.count, totalMinutes: row.totalMinutes };
  }

  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    timesheets,
    summary: {
      pendingApprovalsCount: statusMap.submitted?.count || 0,
      submittedHours: Number(((statusMap.submitted?.totalMinutes || 0) / 60).toFixed(2)),
      approvedCount: statusMap.approved?.count || 0,
      approvedHours: Number(((statusMap.approved?.totalMinutes || 0) / 60).toFixed(2)),
    },
    teamWorkload: teamSummary,
    pagination: { page, limit, total, totalPages },
  };
}

async function reviewTimesheet(timesheetId, managerId, decision, reviewComment = '') {
  const timesheet = await Timesheet.findById(timesheetId);
  if (!timesheet) {
    throw new AppError('Timesheet not found', 404, 'TIMESHEET_NOT_FOUND');
  }

  if (timesheet.employee.toString() === managerId) {
    throw new AppError(
      'Managers cannot approve or reject their own timesheets',
      403,
      'CANNOT_SELF_APPROVE'
    );
  }

  if (timesheet.status !== 'submitted') {
    throw new AppError(
      'Only submitted timesheets can be reviewed',
      400,
      'INVALID_TIMESHEET_STATUS'
    );
  }

  timesheet.status = decision;
  timesheet.reviewedBy = managerId;
  timesheet.reviewedAt = new Date();
  timesheet.reviewComment = reviewComment || '';
  await timesheet.save();

  await TimeEntry.updateMany({ timesheet: timesheet._id }, { $set: { status: decision } });

  const isApproved = decision === 'approved';
  await createNotification({
    recipientId: timesheet.employee,
    actorId: managerId,
    type: isApproved ? 'timesheet_approved' : 'timesheet_rejected',
    title: isApproved ? 'Timesheet approved' : 'Timesheet rejected',
    message: isApproved
      ? `Your timesheet for week of ${timesheet.weekStartDate.toISOString().slice(0, 10)} was approved.`
      : `Your timesheet for week of ${timesheet.weekStartDate.toISOString().slice(0, 10)} was rejected: ${reviewComment}`,
    resourceType: 'timesheet',
    resourceId: timesheet._id,
    link: '/timesheets',
  });

  await Activity.record({
    userId: managerId,
    entityType: 'timesheet',
    entityId: timesheet._id,
    action: isApproved ? 'TIMESHEET_APPROVED' : 'TIMESHEET_REJECTED',
    description: isApproved
      ? `Approved timesheet (${(timesheet.totalMinutes / 60).toFixed(1)}h)`
      : `Rejected timesheet: ${reviewComment}`,
    metadata: { employeeId: timesheet.employee.toString(), totalMinutes: timesheet.totalMinutes },
  });

  return populateTimesheet(timesheet);
}

module.exports = {
  getWeekBoundsUtc,
  toUtcDateOnly,
  recalculateTimesheet,
  getMyTimesheet,
  createTimeEntry,
  updateTimeEntry,
  deleteTimeEntry,
  submitTimesheet,
  listManagerTimesheets,
  reviewTimesheet,
};
