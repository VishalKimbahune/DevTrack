const { z } = require('zod');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid identifier format');

const optionalObjectId = z.preprocess(
  (val) => (val === '' ? null : val),
  objectIdSchema.nullable().optional()
);

const optionalDateTime = z.preprocess((val) => {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  if (val instanceof Date) return val;
  if (typeof val === 'string') {
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? val : parsed;
  }
  return val;
}, z.date({ invalid_type_error: 'Invalid date/time format' }).nullable().optional());

const getMyTimesheetSchema = {
  query: z.object({
    weekStart: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().optional()
    ),
  }),
};

const createTimeEntrySchema = {
  body: z
    .object({
      mode: z.enum(['manual', 'timer']).optional().default('manual'),
      project: objectIdSchema,
      task: optionalObjectId,
      description: z
        .string({ required_error: 'Description is required' })
        .trim()
        .min(3, 'Description must be at least 3 characters')
        .max(500, 'Description must be at most 500 characters'),
      date: optionalDateTime,
      startTime: optionalDateTime,
      endTime: optionalDateTime,
      durationMinutes: z.preprocess(
        (val) => (val === '' || val === null ? undefined : val),
        z.coerce
          .number({ invalid_type_error: 'Duration must be a number' })
          .int('Duration must be a whole number of minutes')
          .min(1, 'Duration must be at least 1 minute')
          .max(1440, 'Single entry cannot exceed 1440 minutes (24 hours)')
          .optional()
      ),
      billable: z.boolean().optional().default(true),
    })
    .superRefine((data, ctx) => {
      if (data.mode === 'manual') {
        const hasRange = Boolean(data.startTime && data.endTime);
        if (!hasRange && data.durationMinutes === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['durationMinutes'],
            message: 'Provide durationMinutes or both startTime and endTime',
          });
        }
        if ((data.startTime && !data.endTime) || (!data.startTime && data.endTime)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['endTime'],
            message: 'Provide both startTime and endTime when specifying a time range',
          });
        }
        if (data.startTime && data.endTime && data.endTime <= data.startTime) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['endTime'],
            message: 'End time must be after start time',
          });
        }
      }
    }),
};

const updateTimeEntrySchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      stopTimer: z.boolean().optional(),
      project: objectIdSchema.optional(),
      task: optionalObjectId,
      description: z.string().trim().min(3).max(500).optional(),
      date: optionalDateTime,
      startTime: optionalDateTime,
      endTime: optionalDateTime,
      durationMinutes: z.preprocess(
        (val) => (val === '' || val === null ? undefined : val),
        z.coerce.number().int().min(1).max(1440).optional()
      ),
      billable: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update time entry',
    }),
};

const timeEntryIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const submitTimesheetSchema = {
  body: z.object({
    weekStart: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().optional()
    ),
  }),
};

const listManagerTimesheetsSchema = {
  query: z.object({
    status: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(['draft', 'submitted', 'approved', 'rejected']).optional()
    ),
    employee: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
    department: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
    project: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
    startDate: optionalDateTime,
    endDate: optionalDateTime,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

const approveTimesheetSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      reviewComment: z.string().trim().max(500).optional().default(''),
    })
    .optional()
    .default({ reviewComment: '' }),
};

const rejectTimesheetSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    reviewComment: z
      .string({ required_error: 'Rejection reason is required' })
      .trim()
      .min(3, 'Rejection comment must be at least 3 characters')
      .max(500, 'Rejection comment must be at most 500 characters'),
  }),
};

module.exports = {
  getMyTimesheetSchema,
  createTimeEntrySchema,
  updateTimeEntrySchema,
  timeEntryIdParamSchema,
  submitTimesheetSchema,
  listManagerTimesheetsSchema,
  approveTimesheetSchema,
  rejectTimesheetSchema,
};
