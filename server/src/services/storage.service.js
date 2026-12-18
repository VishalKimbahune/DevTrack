const crypto = require('crypto');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');
const { sanitizeFilenameForHeader } = require('../utils/filename');

const DEFAULT_UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');

function getActiveProvider() {
  const configured = (process.env.STORAGE_PROVIDER || env.storageProvider || 'local')
    .trim()
    .toLowerCase();
  return configured === 's3' ? 's3' : 'local';
}

function getLocalUploadRoot() {
  const configuredDir = process.env.LOCAL_UPLOAD_DIR || env.localUploadDir;
  if (!configuredDir) return DEFAULT_UPLOAD_ROOT;
  return path.isAbsolute(configuredDir)
    ? path.resolve(configuredDir)
    : path.resolve(__dirname, '../../', configuredDir);
}

function sanitizeStorageKey(storageKey) {
  if (!storageKey || typeof storageKey !== 'string') {
    throw new AppError('Invalid storage key', 400, 'INVALID_STORAGE_KEY');
  }
  const normalized = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
  if (normalized.includes('..') || normalized.includes('\0')) {
    throw new AppError('Path traversal detected in storage key', 400, 'INVALID_STORAGE_KEY');
  }
  return normalized;
}

function resolveSafeLocalPath(storageKey) {
  const root = getLocalUploadRoot();
  const safeKey = sanitizeStorageKey(storageKey);
  const fullPath = path.resolve(root, safeKey);
  const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  if (!fullPath.startsWith(rootPrefix)) {
    throw new AppError('Invalid storage path', 400, 'INVALID_STORAGE_KEY');
  }
  return fullPath;
}

function buildSafeStorageKey(projectId, ext) {
  const safeExt = String(ext || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
  const safeProject = String(projectId).replace(/[^a-fA-F0-9]/g, '');
  const uniqueName = `${crypto.randomUUID()}${safeExt}`;
  return `${safeProject}/${uniqueName}`;
}

function getS3Client() {
  const bucket = process.env.S3_BUCKET || env.s3Bucket;
  const region = process.env.S3_REGION || env.s3Region || 'us-east-1';
  const endpoint = process.env.S3_ENDPOINT || env.s3Endpoint;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID || env.s3AccessKeyId;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || env.s3SecretAccessKey;

  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new AppError(
      'S3 storage credentials are not completely configured',
      500,
      'STORAGE_CONFIG_ERROR'
    );
  }

  const client = new S3Client({
    region,
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucket };
}

async function saveFile({ projectId, extension, buffer, mimeType }) {
  const provider = getActiveProvider();
  const storageKey = buildSafeStorageKey(projectId, extension);

  if (provider === 's3') {
    const { client, bucket } = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType,
      })
    );
    return { storageKey, storageProvider: 's3' };
  }

  const destPath = resolveSafeLocalPath(storageKey);
  await fsp.mkdir(path.dirname(destPath), { recursive: true });
  await fsp.writeFile(destPath, buffer);
  return { storageKey, storageProvider: 'local' };
}

async function getSignedDownloadUrl({
  storageKey,
  originalFilename,
  mimeType,
  inline = false,
}) {
  const { client, bucket } = getS3Client();
  const safeKey = sanitizeStorageKey(storageKey);
  const safeFilename = sanitizeFilenameForHeader(originalFilename, 'document');
  const disposition = inline ? 'inline' : 'attachment';
  const expiresIn = Number(
    process.env.S3_SIGNED_URL_EXPIRES_SECONDS || env.s3SignedUrlExpiresSeconds || 300
  );

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: safeKey,
    ResponseContentDisposition: `${disposition}; filename="${safeFilename}"`,
    ResponseContentType: mimeType,
  });

  const url = await getSignedUrl(client, command, { expiresIn });
  return { url, expiresIn };
}

async function getReadableFileStream({ storageKey, storageProvider }) {
  const provider = storageProvider || getActiveProvider();
  const safeKey = sanitizeStorageKey(storageKey);

  if (provider === 's3') {
    const { client, bucket } = getS3Client();
    const response = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: safeKey,
      })
    );
    return response.Body;
  }

  const filePath = resolveSafeLocalPath(safeKey);
  if (!fs.existsSync(filePath)) {
    throw new AppError('Stored file could not be found', 404, 'FILE_NOT_FOUND');
  }
  return fs.createReadStream(filePath);
}

async function deleteFile({ storageKey, storageProvider }) {
  if (!storageKey) return;
  const provider = storageProvider || getActiveProvider();
  const safeKey = sanitizeStorageKey(storageKey);

  if (provider === 's3') {
    const { client, bucket } = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: safeKey,
      })
    );
    return;
  }

  const filePath = resolveSafeLocalPath(safeKey);
  try {
    await fsp.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      throw err;
    }
  }
}

module.exports = {
  getActiveProvider,
  getLocalUploadRoot,
  sanitizeStorageKey,
  resolveSafeLocalPath,
  buildSafeStorageKey,
  saveFile,
  getSignedDownloadUrl,
  getReadableFileStream,
  deleteFile,
};
