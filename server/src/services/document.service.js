const { ProjectDocument } = require('../models/ProjectDocument.model');
const { Project } = require('../models/Project.model');
const { Task } = require('../models/Task.model');
const { Issue } = require('../models/Issue.model');
const { Activity } = require('../models/Activity.model');
const AppError = require('../utils/AppError');
const {
  SAFE_USER_FIELDS,
  escapeRegex,
  getIdString,
  getAuthorizedProject,
} = require('./project.service');
const { validateUploadedFile } = require('../middleware/upload.middleware');
const storageService = require('./storage.service');
const { createNotification } = require('./notification.service');

async function populateDocument(doc) {
  return doc.populate([
    { path: 'project', select: 'name status owner' },
    { path: 'uploadedBy', select: SAFE_USER_FIELDS },
    { path: 'relatedTask', select: 'title status' },
    { path: 'relatedIssue', select: 'title severity status' },
  ]);
}

async function validateRelatedArtifacts(projectId, { relatedTask, relatedIssue }) {
  if (relatedTask) {
    const task = await Task.findById(relatedTask).select('_id project');
    if (!task) {
      throw new AppError('Related task not found', 404, 'TASK_NOT_FOUND');
    }
    if (task.project.toString() !== projectId.toString()) {
      throw new AppError('Related task does not belong to this project', 400, 'CROSS_PROJECT_TASK');
    }
  }

  if (relatedIssue) {
    const issue = await Issue.findById(relatedIssue).select('_id project');
    if (!issue) {
      throw new AppError('Related issue not found', 404, 'ISSUE_NOT_FOUND');
    }
    if (issue.project.toString() !== projectId.toString()) {
      throw new AppError('Related issue does not belong to this project', 400, 'CROSS_PROJECT_ISSUE');
    }
  }
}

async function uploadDocument(projectId, actor, file, metadata) {
  const project = await getAuthorizedProject(projectId, actor.id);
  const { originalFilename, extension, mimeType } = validateUploadedFile(file);

  await validateRelatedArtifacts(project._id, {
    relatedTask: metadata.relatedTask,
    relatedIssue: metadata.relatedIssue,
  });

  const { storageKey, storageProvider } = await storageService.saveFile({
    projectId: project._id.toString(),
    extension,
    buffer: file.buffer,
    mimeType,
  });

  let doc;
  try {
    doc = await ProjectDocument.create({
      project: project._id,
      uploadedBy: actor.id,
      name: metadata.name,
      originalFilename,
      storageKey,
      storageProvider,
      mimeType,
      size: file.size,
      category: metadata.category || 'other',
      description: metadata.description || '',
      relatedTask: metadata.relatedTask || null,
      relatedIssue: metadata.relatedIssue || null,
    });
  } catch (err) {
    await storageService.deleteFile({ storageKey, storageProvider }).catch(() => {});
    throw err;
  }

  await Activity.record({
    userId: actor.id,
    projectId: project._id,
    entityType: 'document',
    entityId: doc._id,
    action: 'DOCUMENT_UPLOADED',
    description: `Uploaded document "${doc.name}" (${originalFilename})`,
    metadata: { category: doc.category, size: doc.size, mimeType },
  });

  const recipients = Array.from(
    new Set(
      [project.owner, ...(project.members || [])]
        .map((id) => getIdString(id))
        .filter((id) => id && id !== actor.id)
    )
  );
  await Promise.all(
    recipients.map((recipientId) =>
      createNotification({
        recipientId,
        actorId: actor.id,
        type: 'document_uploaded',
        title: 'New project document uploaded',
        message: `${actor.name} uploaded "${doc.name}" in ${project.name}.`,
        resourceType: 'document',
        resourceId: doc._id,
        link: `/projects/${project._id}/documents`,
      })
    )
  );

  return populateDocument(doc);
}

async function listDocumentsByFilter(baseFilter, { category, relatedTask, relatedIssue, search, page = 1, limit = 20 }) {
  const filter = { ...baseFilter };
  if (category) filter.category = category;
  if (relatedTask) filter.relatedTask = relatedTask;
  if (relatedIssue) filter.relatedIssue = relatedIssue;
  if (search) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: regex }, { originalFilename: regex }, { description: regex }];
  }

  const skip = (page - 1) * limit;
  const [documents, total] = await Promise.all([
    ProjectDocument.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('project', 'name status owner')
      .populate('uploadedBy', SAFE_USER_FIELDS)
      .populate('relatedTask', 'title status')
      .populate('relatedIssue', 'title severity status'),
    ProjectDocument.countDocuments(filter),
  ]);

  return {
    documents,
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 1 : Math.ceil(total / limit),
    },
  };
}

async function listProjectDocuments(projectId, userId, query) {
  await getAuthorizedProject(projectId, userId);
  return listDocumentsByFilter({ project: projectId }, query);
}

async function listAccessibleDocuments(userId, query = {}) {
  const accessible = await Project.find({
    $or: [{ owner: userId }, { members: userId }],
  })
    .select('_id')
    .lean();
  const accessibleIds = accessible.map((p) => p._id.toString());

  if (query.project && !accessibleIds.includes(query.project)) {
    throw new AppError('You do not have access to this project', 403, 'FORBIDDEN');
  }

  return listDocumentsByFilter(
    { project: query.project || { $in: accessibleIds } },
    query
  );
}

async function getAuthorizedDocument(documentId, userId) {
  const doc = await ProjectDocument.findById(documentId);
  if (!doc) {
    throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
  }
  const project = await getAuthorizedProject(doc.project, userId);
  return { doc, project };
}

async function getDocumentById(documentId, userId) {
  const { doc } = await getAuthorizedDocument(documentId, userId);
  return populateDocument(doc);
}

async function getDocumentDownload(documentId, userId, { inline = false, mode = 'stream' } = {}) {
  const { doc } = await getAuthorizedDocument(documentId, userId);

  if (mode === 'signed-url' && doc.storageProvider === 's3') {
    const signed = await storageService.getSignedDownloadUrl({
      storageKey: doc.storageKey,
      originalFilename: doc.originalFilename,
      mimeType: doc.mimeType,
      inline,
    });
    return { type: 'signed-url', doc, ...signed };
  }

  const stream = await storageService.getReadableFileStream({
    storageKey: doc.storageKey,
    storageProvider: doc.storageProvider,
  });
  return { type: 'stream', doc, stream };
}

async function deleteDocument(documentId, actor) {
  const { doc } = await getAuthorizedDocument(documentId, actor.id);

  const isManager = actor.role === 'MANAGER';
  const isUploader = getIdString(doc.uploadedBy) === actor.id;
  if (!isManager && !isUploader) {
    throw new AppError(
      'Only managers or the document uploader can delete this document',
      403,
      'FORBIDDEN'
    );
  }

  await storageService.deleteFile({
    storageKey: doc.storageKey,
    storageProvider: doc.storageProvider,
  });
  await doc.deleteOne();

  await Activity.record({
    userId: actor.id,
    projectId: doc.project,
    entityType: 'document',
    entityId: doc._id,
    action: 'DOCUMENT_DELETED',
    description: `Deleted document "${doc.name}" (${doc.originalFilename})`,
  });
}

module.exports = {
  uploadDocument,
  listProjectDocuments,
  listAccessibleDocuments,
  getDocumentById,
  getDocumentDownload,
  deleteDocument,
};
