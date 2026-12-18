const { z } = require('zod');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid identifier format');

const optionalObjectId = z.preprocess(
  (val) => (val === '' ? null : val),
  objectIdSchema.nullable().optional()
);

const createTeamSchema = {
  body: z.object({
    name: z
      .string({ required_error: 'Team name is required' })
      .trim()
      .min(2, 'Team name must be at least 2 characters')
      .max(80, 'Team name must be at most 80 characters'),
    description: z.string().trim().max(500).optional().default(''),
    department: objectIdSchema,
    lead: optionalObjectId,
    members: z.array(objectIdSchema).optional().default([]),
  }),
};

const updateTeamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      description: z.string().trim().max(500).optional(),
      department: objectIdSchema.optional(),
      lead: optionalObjectId,
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const listTeamsSchema = {
  query: z.object({
    department: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
  }),
};

const teamIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const addTeamMemberSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    userId: objectIdSchema,
  }),
};

const removeTeamMemberSchema = {
  params: z.object({
    id: objectIdSchema,
    userId: objectIdSchema,
  }),
};

module.exports = {
  createTeamSchema,
  updateTeamSchema,
  listTeamsSchema,
  teamIdParamSchema,
  addTeamMemberSchema,
  removeTeamMemberSchema,
};
