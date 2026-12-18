const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const timesheetService = require('../services/timesheet.service');

const getMyTimesheet = asyncHandler(async (req, res) => {
  const data = await timesheetService.getMyTimesheet(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Timesheet retrieved successfully',
    data,
  });
});

const createTimeEntry = asyncHandler(async (req, res) => {
  const entry = await timesheetService.createTimeEntry(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Time entry created successfully',
    data: { entry },
  });
});

const updateTimeEntry = asyncHandler(async (req, res) => {
  const entry = await timesheetService.updateTimeEntry(req.params.id, req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Time entry updated successfully',
    data: { entry },
  });
});

const deleteTimeEntry = asyncHandler(async (req, res) => {
  await timesheetService.deleteTimeEntry(req.params.id, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Time entry deleted successfully',
    data: null,
  });
});

const submitTimesheet = asyncHandler(async (req, res) => {
  const timesheet = await timesheetService.submitTimesheet(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Timesheet submitted for approval',
    data: { timesheet },
  });
});

const listManagerTimesheets = asyncHandler(async (req, res) => {
  const { timesheets, summary, teamWorkload, pagination } =
    await timesheetService.listManagerTimesheets(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Manager timesheets retrieved successfully',
    data: { timesheets, summary, teamWorkload },
    meta: { pagination },
  });
});

const approveTimesheet = asyncHandler(async (req, res) => {
  const timesheet = await timesheetService.reviewTimesheet(
    req.params.id,
    req.user.id,
    'approved',
    req.body?.reviewComment || ''
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Timesheet approved successfully',
    data: { timesheet },
  });
});

const rejectTimesheet = asyncHandler(async (req, res) => {
  const timesheet = await timesheetService.reviewTimesheet(
    req.params.id,
    req.user.id,
    'rejected',
    req.body.reviewComment
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Timesheet rejected',
    data: { timesheet },
  });
});

module.exports = {
  getMyTimesheet,
  createTimeEntry,
  updateTimeEntry,
  deleteTimeEntry,
  submitTimesheet,
  listManagerTimesheets,
  approveTimesheet,
  rejectTimesheet,
};
