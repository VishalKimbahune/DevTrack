const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { sanitizeFilenameForHeader } = require('../utils/filename');
const documentService = require('../services/document.service');

const listAccessibleDocuments = asyncHandler(async (req, res) => {
  const { documents, pagination } = await documentService.listAccessibleDocuments(
    req.user.id,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Documents retrieved successfully',
    data: { documents },
    meta: { pagination },
  });
});

const listProjectDocuments = asyncHandler(async (req, res) => {
  const { documents, pagination } = await documentService.listProjectDocuments(
    req.params.projectId,
    req.user.id,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project documents retrieved successfully',
    data: { documents },
    meta: { pagination },
  });
});

const uploadDocument = asyncHandler(async (req, res) => {
  const document = await documentService.uploadDocument(
    req.params.projectId,
    req.user,
    req.file,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Document uploaded successfully',
    data: { document },
  });
});

const getDocumentById = asyncHandler(async (req, res) => {
  const document = await documentService.getDocumentById(req.params.id, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Document metadata retrieved successfully',
    data: { document },
  });
});

const downloadDocument = asyncHandler(async (req, res) => {
  const inline = req.query.inline === 'true';
  const mode = req.query.mode === 'signed-url' ? 'signed-url' : 'stream';

  const result = await documentService.getDocumentDownload(req.params.id, req.user.id, {
    inline,
    mode,
  });

  if (result.type === 'signed-url') {
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed download URL generated successfully',
      data: { url: result.url, expiresIn: result.expiresIn },
    });
  }

  const safeName = sanitizeFilenameForHeader(result.doc.originalFilename, 'document');
  const disposition = inline ? 'inline' : 'attachment';

  res.setHeader('Content-Type', result.doc.mimeType);
  res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');

  return result.stream.pipe(res);
});

const deleteDocument = asyncHandler(async (req, res) => {
  await documentService.deleteDocument(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Document deleted successfully',
    data: null,
  });
});

module.exports = {
  listAccessibleDocuments,
  listProjectDocuments,
  uploadDocument,
  getDocumentById,
  downloadDocument,
  deleteDocument,
};
