const { z } = require('zod');
const { TASK_STATUSES, TASK_PRIORITIES } = require('../models/Task.model');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid identifier format');

const optionalAssigneeSchema = z.preprocess((val) => {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  return val;
}, objectIdSchema.nullable().optional());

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

const createTaskSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  body: z.object({
    title: z
      .string({ required_error: 'Task title is required' })
      .trim()
      .min(3, 'Task title must be at least 3 characters')
      .max(150, 'Task title must be at most 150 characters'),
    description: z
      .string()
      .trim()
      .max(2000, 'Description must be at most 2000 characters')
      .optional()
      .default(''),
    status: z.enum(TASK_STATUSES).optional().default('todo'),
    priority: z.enum(TASK_PRIORITIES).optional().default('medium'),
    assignee: optionalAssigneeSchema,
    dueDate: optionalDateSchema,
  }),
};

const listTasksSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: z.object({
    search: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().max(150).optional()
    ),
    status: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(TASK_STATUSES).optional()
    ),
    priority: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(TASK_PRIORITIES).optional()
    ),
    assignee: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.union([z.literal('unassigned'), objectIdSchema]).optional()
    ),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
};

const taskIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const updateTaskSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(3, 'Task title must be at least 3 characters')
        .max(150, 'Task title must be at most 150 characters')
        .optional(),
      description: z
        .string()
        .trim()
        .max(2000, 'Description must be at most 2000 characters')
        .optional(),
      status: z.enum(TASK_STATUSES).optional(),
      priority: z.enum(TASK_PRIORITIES).optional(),
      assignee: optionalAssigneeSchema,
      dueDate: optionalDateSchema,
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const updateTaskStatusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    status: z.enum(TASK_STATUSES, {
      required_error: 'Status is required',
      invalid_type_error: 'Status must be todo, in-progress, in-review, or done',
    }),
  }),
};

const assignTaskSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    assignee: z.preprocess(
      (val) => (val === '' ? null : val),
      objectIdSchema.nullable()
    ),
  }),
};

const createTaskCommentSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    content: z
      .string({ required_error: 'Comment content is required' })
      .trim()
      .min(1, 'Comment cannot be empty')
      .max(2000, 'Comment must be at most 2000 characters'),
  }),
};

module.exports = {
  createTaskSchema,
  listTasksSchema,
  taskIdParamSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
  assignTaskSchema,
  createTaskCommentSchema,
};
