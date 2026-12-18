const express = require('express');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate } = require('../middleware/auth.middleware');
const { createDocumentUploadMiddleware } = require('../middleware/upload.middleware');
const { getAuthorizedProject } = require('../services/project.service');
const {
  listAccessibleDocumentsSchema,
  listProjectDocumentsSchema,
  projectIdParamSchema,
  uploadDocumentSchema,
  documentIdParamSchema,
} = require('../validators/document.validator');
const documentController = require('../controllers/document.controller');

const handleUpload = createDocumentUploadMiddleware();

const requireProjectAccess = asyncHandler(async (req, _res, next) => {
  await getAuthorizedProject(req.params.projectId, req.user.id);
  return next();
});

const projectDocumentRouter = express.Router({ mergeParams: true });
projectDocumentRouter.use(authenticate);
projectDocumentRouter.get(
  '/',
  validate(listProjectDocumentsSchema),
  documentController.listProjectDocuments
);
projectDocumentRouter.post(
  '/',
  validate(projectIdParamSchema),
  requireProjectAccess,
  handleUpload,
  validate(uploadDocumentSchema),
  documentController.uploadDocument
);

const documentRouter = express.Router();
documentRouter.use(authenticate);
documentRouter.get(
  '/',
  validate(listAccessibleDocumentsSchema),
  documentController.listAccessibleDocuments
);
documentRouter.get('/:id', validate(documentIdParamSchema), documentController.getDocumentById);
documentRouter.get(
  '/:id/download',
  validate(documentIdParamSchema),
  documentController.downloadDocument
);
documentRouter.delete('/:id', validate(documentIdParamSchema), documentController.deleteDocument);

module.exports = {
  projectDocumentRouter,
  documentRouter,
};
