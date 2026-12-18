const { z } = require('zod');
const { DOCUMENT_CATEGORIES } = require('../models/ProjectDocument.model');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid identifier format');

const optionalObjectId = z.preprocess(
  (val) => (val === '' ? null : val),
  objectIdSchema.nullable().optional()
);

const listDocumentsQuerySchema = z.object({
  project: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
  category: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.enum(DOCUMENT_CATEGORIES).optional()
  ),
  relatedTask: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
  relatedIssue: z.preprocess((val) => (val === '' ? undefined : val), objectIdSchema.optional()),
  search: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.string().trim().max(150).optional()
  ),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const listAccessibleDocumentsSchema = {
  query: listDocumentsQuerySchema,
};

const listProjectDocumentsSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: listDocumentsQuerySchema,
};

const uploadDocumentSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
  body: z.object({
    name: z
      .string({ required_error: 'Document name is required' })
      .trim()
      .min(2, 'Document name must be at least 2 characters')
      .max(150, 'Document name must be at most 150 characters'),
    category: z.enum(DOCUMENT_CATEGORIES).optional().default('other'),
    description: z.string().trim().max(1000).optional().default(''),
    relatedTask: optionalObjectId,
    relatedIssue: optionalObjectId,
  }),
};

const projectIdParamSchema = {
  params: z.object({
    projectId: objectIdSchema,
  }),
};

const documentIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

module.exports = {
  listAccessibleDocumentsSchema,
  listProjectDocumentsSchema,
  projectIdParamSchema,
  uploadDocumentSchema,
  documentIdParamSchema,
};
