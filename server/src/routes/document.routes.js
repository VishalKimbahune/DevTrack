const express = require('express');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth.middleware');
const { createDocumentUploadMiddleware } = require('../middleware/upload.middleware');
const {
  listAccessibleDocumentsSchema,
  listProjectDocumentsSchema,
  uploadDocumentSchema,
  documentIdParamSchema,
} = require('../validators/document.validator');
const documentController = require('../controllers/document.controller');

const handleUpload = createDocumentUploadMiddleware();

const projectDocumentRouter = express.Router({ mergeParams: true });
projectDocumentRouter.use(authenticate);
projectDocumentRouter.get(
  '/',
  validate(listProjectDocumentsSchema),
  documentController.listProjectDocuments
);
projectDocumentRouter.post(
  '/',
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
