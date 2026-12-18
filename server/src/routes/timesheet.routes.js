const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const {
  getMyTimesheetSchema,
  createTimeEntrySchema,
  updateTimeEntrySchema,
  timeEntryIdParamSchema,
  submitTimesheetSchema,
  listManagerTimesheetsSchema,
  approveTimesheetSchema,
  rejectTimesheetSchema,
} = require('../validators/timesheet.validator');
const timesheetController = require('../controllers/timesheet.controller');

const router = express.Router();

router.use(authenticate);

router.get('/my', validate(getMyTimesheetSchema), timesheetController.getMyTimesheet);
router.post('/entries', validate(createTimeEntrySchema), timesheetController.createTimeEntry);
router.patch('/entries/:id', validate(updateTimeEntrySchema), timesheetController.updateTimeEntry);
router.delete('/entries/:id', validate(timeEntryIdParamSchema), timesheetController.deleteTimeEntry);
router.post('/submit', validate(submitTimesheetSchema), timesheetController.submitTimesheet);

router.get(
  '/manager',
  requireManager,
  validate(listManagerTimesheetsSchema),
  timesheetController.listManagerTimesheets
);
router.patch(
  '/:id/approve',
  requireManager,
  validate(approveTimesheetSchema),
  timesheetController.approveTimesheet
);
router.patch(
  '/:id/reject',
  requireManager,
  validate(rejectTimesheetSchema),
  timesheetController.rejectTimesheet
);

module.exports = router;
