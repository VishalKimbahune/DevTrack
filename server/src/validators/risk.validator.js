const { z } = require('zod');
const {
  RISK_TYPES,
  RISK_CATEGORIES,
  RISK_PROBABILITIES,
  RISK_IMPACTS,
  RISK_SEVERITIES,
  RISK_STATUSES,
} = require('../models/ProjectRisk.model');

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

const listRisksQuerySchema = z.object({
  project: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
  type: z.preprocess((val) => (val === '' ? undefined : val), z.enum(RISK_TYPES).optional()),
  category: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.enum(RISK_CATEGORIES).optional()
  ),
  severity: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.enum(RISK_SEVERITIES).optional()
  ),
  status: z.preprocess((val) => (val === '' ? undefined : val), z.enum(RISK_STATUSES).optional()),
  search: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.string().trim().max(150).optional()
  ),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const listAccessibleRisksSchema = {
  query: listRisksQuerySchema,
};

const listProjectRisksSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: listRisksQuerySchema,
};

const createRiskSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  body: z.object({
    title: z
      .string({ required_error: 'Risk title is required' })
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(150, 'Title must be at most 150 characters'),
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(3, 'Description must be at least 3 characters')
      .max(3000, 'Description must be at most 3000 characters'),
    type: z.enum(RISK_TYPES).optional().default('risk'),
    category: z.enum(RISK_CATEGORIES).optional().default('technical'),
    probability: z.enum(RISK_PROBABILITIES).optional().default('medium'),
    impact: z.enum(RISK_IMPACTS).optional().default('medium'),
    owner: optionalObjectId,
    mitigationPlan: z.string().trim().max(2000).optional().default(''),
    dueDate: optionalDateSchema,
  }),
};

const riskIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const updateRiskSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      title: z.string().trim().min(3).max(150).optional(),
      description: z.string().trim().min(3).max(3000).optional(),
      type: z.enum(RISK_TYPES).optional(),
      category: z.enum(RISK_CATEGORIES).optional(),
      probability: z.enum(RISK_PROBABILITIES).optional(),
      impact: z.enum(RISK_IMPACTS).optional(),
      status: z.enum(RISK_STATUSES).optional(),
      owner: optionalObjectId,
      mitigationPlan: z.string().trim().max(2000).optional(),
      dueDate: optionalDateSchema,
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const updateRiskStatusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    status: z.enum(RISK_STATUSES),
    mitigationPlan: z.string().trim().max(2000).optional(),
  }),
};

const assignRiskSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    owner: optionalObjectId,
  }),
};

const createRiskCommentSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    content: z
      .string({ required_error: 'Comment is required' })
      .trim()
      .min(1, 'Comment cannot be empty')
      .max(2000, 'Comment must be at most 2000 characters'),
  }),
};

module.exports = {
  listAccessibleRisksSchema,
  listProjectRisksSchema,
  createRiskSchema,
  riskIdParamSchema,
  updateRiskSchema,
  updateRiskStatusSchema,
  assignRiskSchema,
  createRiskCommentSchema,
};
