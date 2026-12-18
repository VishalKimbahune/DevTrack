const { z } = require('zod');
const { PROJECT_STATUSES } = require('../models/Project.model');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid identifier format');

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

const createProjectSchema = {
  body: z
    .object({
      name: z
        .string({ required_error: 'Project name is required' })
        .trim()
        .min(3, 'Project name must be at least 3 characters')
        .max(100, 'Project name must be at most 100 characters'),
      description: z
        .string()
        .trim()
        .max(1000, 'Description must be at most 1000 characters')
        .optional()
        .default(''),
      status: z.enum(PROJECT_STATUSES).optional().default('planning'),
      owner: objectIdSchema.optional(),
      startDate: optionalDateSchema,
      dueDate: optionalDateSchema,
    })
    .refine(
      (data) => {
        if (data.startDate && data.dueDate) {
          return data.dueDate >= data.startDate;
        }
        return true;
      },
      {
        message: 'Due date cannot be earlier than start date',
        path: ['dueDate'],
      }
    ),
};

const updateProjectSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(3, 'Project name must be at least 3 characters')
        .max(100, 'Project name must be at most 100 characters')
        .optional(),
      description: z
        .string()
        .trim()
        .max(1000, 'Description must be at most 1000 characters')
        .optional(),
      status: z.enum(PROJECT_STATUSES).optional(),
      owner: objectIdSchema.optional(),
      startDate: optionalDateSchema,
      dueDate: optionalDateSchema,
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    })
    .refine(
      (data) => {
        if (data.startDate && data.dueDate) {
          return data.dueDate >= data.startDate;
        }
        return true;
      },
      {
        message: 'Due date cannot be earlier than start date',
        path: ['dueDate'],
      }
    ),
};

const projectIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const listProjectsSchema = {
  query: z.object({
    search: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().max(100).optional()
    ),
    status: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(PROJECT_STATUSES).optional()
    ),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
};

const addMemberSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      userId: objectIdSchema.optional(),
      email: z.string().trim().toLowerCase().email('Please provide a valid email address').optional(),
    })
    .refine((data) => Boolean(data.userId || data.email), {
      message: 'Either userId or email is required',
    }),
};

const removeMemberSchema = {
  params: z.object({
    id: objectIdSchema,
    userId: objectIdSchema,
  }),
};

module.exports = {
  createProjectSchema,
  updateProjectSchema,
  projectIdParamSchema,
  listProjectsSchema,
  addMemberSchema,
  removeMemberSchema,
};
