const { z } = require('zod');
const { MILESTONE_STATUSES } = require('../models/Milestone.model');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid identifier format');

const optionalObjectId = z.preprocess(
  (val) => (val === '' ? null : val),
  objectIdSchema.nullable().optional()
);

const optionalDateSchema = z.preprocess((val) => {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  if (val instanceof Date) return val;
  if (typeof val === 'string') {
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? val : parsed;
  }
  return val;
}, z.date({ invalid_type_error: 'Invalid date format' }).nullable().optional());

const requiredDateSchema = z.preprocess((val) => {
  if (val instanceof Date) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? val : parsed;
  }
  return val;
}, z.date({ required_error: 'Due date is required', invalid_type_error: 'Invalid due date format' }));

const listAccessibleMilestonesSchema = {
  query: z.object({
    project: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
    status: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(MILESTONE_STATUSES).optional()
    ),
    search: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().max(120).optional()
    ),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

const listProjectMilestonesSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: z.object({
    status: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(MILESTONE_STATUSES).optional()
    ),
    search: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().max(120).optional()
    ),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

const createMilestoneSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  body: z
    .object({
      name: z
        .string({ required_error: 'Milestone name is required' })
        .trim()
        .min(3, 'Milestone name must be at least 3 characters')
        .max(120, 'Milestone name must be at most 120 characters'),
      description: z.string().trim().max(1500).optional().default(''),
      startDate: optionalDateSchema,
      dueDate: requiredDateSchema,
      status: z.enum(MILESTONE_STATUSES).optional().default('upcoming'),
      owner: optionalObjectId,
      linkedTasks: z.array(objectIdSchema).max(200).optional().default([]),
    })
    .refine(
      (data) => !data.startDate || !data.dueDate || data.dueDate >= data.startDate,
      { message: 'Due date cannot be earlier than start date', path: ['dueDate'] }
    ),
};

const milestoneIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const updateMilestoneSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().max(1500).optional(),
      startDate: optionalDateSchema,
      dueDate: optionalDateSchema,
      status: z.enum(MILESTONE_STATUSES).optional(),
      owner: optionalObjectId,
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const updateMilestoneTasksSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    linkedTasks: z.array(objectIdSchema).max(200),
  }),
};

module.exports = {
  listAccessibleMilestonesSchema,
  listProjectMilestonesSchema,
  createMilestoneSchema,
  milestoneIdParamSchema,
  updateMilestoneSchema,
  updateMilestoneTasksSchema,
};
