const { z } = require('zod');
const { ISSUE_TYPES, ISSUE_SEVERITIES, ISSUE_STATUSES } = require('../models/Issue.model');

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

const createIssueSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  body: z.object({
    title: z
      .string({ required_error: 'Issue title is required' })
      .trim()
      .min(3, 'Issue title must be at least 3 characters')
      .max(150, 'Issue title must be at most 150 characters'),
    description: z
      .string({ required_error: 'Issue description is required' })
      .trim()
      .min(1, 'Issue description is required')
      .max(3000, 'Description must be at most 3000 characters'),
    type: z.enum(ISSUE_TYPES).optional().default('bug'),
    severity: z.enum(ISSUE_SEVERITIES).optional().default('medium'),
    status: z.enum(ISSUE_STATUSES).optional().default('open'),
    assignee: optionalAssigneeSchema,
    dueDate: optionalDateSchema,
  }),
};

const listIssuesSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: z.object({
    search: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().max(150).optional()
    ),
    type: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(ISSUE_TYPES).optional()
    ),
    severity: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(ISSUE_SEVERITIES).optional()
    ),
    status: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(ISSUE_STATUSES).optional()
    ),
    assignee: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.union([z.literal('unassigned'), objectIdSchema]).optional()
    ),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  }),
};

const issueIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const updateIssueSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(3, 'Issue title must be at least 3 characters')
        .max(150, 'Issue title must be at most 150 characters')
        .optional(),
      description: z
        .string()
        .trim()
        .min(1, 'Issue description is required')
        .max(3000, 'Description must be at most 3000 characters')
        .optional(),
      type: z.enum(ISSUE_TYPES).optional(),
      severity: z.enum(ISSUE_SEVERITIES).optional(),
      status: z.enum(ISSUE_STATUSES).optional(),
      assignee: optionalAssigneeSchema,
      dueDate: optionalDateSchema,
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const updateIssueStatusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    status: z.enum(ISSUE_STATUSES, {
      required_error: 'Status is required',
      invalid_type_error: 'Status must be open, in-progress, resolved, or closed',
    }),
  }),
};

const assignIssueSchema = {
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

const createCommentSchema = {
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
  createIssueSchema,
  listIssuesSchema,
  issueIdParamSchema,
  updateIssueSchema,
  updateIssueStatusSchema,
  assignIssueSchema,
  createCommentSchema,
};
