const { z } = require('zod');
const User = require('../models/User.model');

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

const listEmployeesSchema = {
  query: z.object({
    search: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().max(100).optional()
    ),
    department: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
    team: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
    status: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(User.EMPLOYMENT_STATUSES).optional()
    ),
    role: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(User.USER_ROLES).optional()
    ),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(12),
  }),
};

const employeeIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const inviteEmployeeSchema = {
  body: z.object({
    name: z
      .string({ required_error: 'Full name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(80, 'Full name must be at most 80 characters'),
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address'),
    employeeId: z.string().trim().toUpperCase().min(3).max(30).optional(),
    role: z.enum(User.USER_ROLES).optional().default('EMPLOYEE'),
    designation: z.string().trim().max(100).optional().default(''),
    department: optionalObjectId,
    team: optionalObjectId,
    reportingManager: optionalObjectId,
    joiningDate: optionalDateSchema,
    skills: z.array(z.string().trim().min(1).max(40)).max(25).optional().default([]),
    phoneNumber: z.string().trim().max(30).optional().default(''),
    profileImageUrl: z.string().trim().max(500).optional().default(''),
  }),
};

const updateEmployeeSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      designation: z.string().trim().max(100).optional(),
      department: optionalObjectId,
      team: optionalObjectId,
      reportingManager: optionalObjectId,
      joiningDate: optionalDateSchema,
      employmentStatus: z.enum(User.EMPLOYMENT_STATUSES).optional(),
      skills: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
      phoneNumber: z.string().trim().max(30).optional(),
      profileImageUrl: z.string().trim().max(500).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const updateEmployeeStatusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    employmentStatus: z.enum(User.EMPLOYMENT_STATUSES),
  }),
};

const updateEmployeeRoleSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    role: z.enum(User.USER_ROLES),
  }),
};

module.exports = {
  listEmployeesSchema,
  employeeIdParamSchema,
  inviteEmployeeSchema,
  updateEmployeeSchema,
  updateEmployeeStatusSchema,
  updateEmployeeRoleSchema,
};
