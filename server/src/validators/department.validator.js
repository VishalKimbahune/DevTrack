const { z } = require('zod');
const { DEPARTMENT_STATUSES } = require('../models/Department.model');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid identifier format');

const optionalObjectId = z.preprocess(
  (val) => (val === '' ? null : val),
  objectIdSchema.nullable().optional()
);

const createDepartmentSchema = {
  body: z.object({
    name: z
      .string({ required_error: 'Department name is required' })
      .trim()
      .min(2, 'Department name must be at least 2 characters')
      .max(80, 'Department name must be at most 80 characters'),
    description: z.string().trim().max(500).optional().default(''),
    head: optionalObjectId,
    status: z.enum(DEPARTMENT_STATUSES).optional().default('active'),
  }),
};

const updateDepartmentSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      description: z.string().trim().max(500).optional(),
      head: optionalObjectId,
      status: z.enum(DEPARTMENT_STATUSES).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const departmentIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

module.exports = {
  createDepartmentSchema,
  updateDepartmentSchema,
  departmentIdParamSchema,
};
