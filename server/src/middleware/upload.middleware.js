const path = require('path');
const multer = require('multer');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');

const DANGEROUS_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.msi',
  '.dll',
  '.com',
  '.scr',
  '.vbs',
  '.js',
  '.mjs',
  '.cjs',
  '.jar',
  '.php',
  '.py',
  '.rb',
  '.pl',
  '.html',
  '.htm',
  '.svg',
]);

const ALLOWED_FILE_TYPES = {
  '.pdf': { mimes: ['application/pdf'], signature: 'pdf' },
  '.png': { mimes: ['image/png'], signature: 'png' },
  '.jpg': { mimes: ['image/jpeg'], signature: 'jpeg' },
  '.jpeg': { mimes: ['image/jpeg'], signature: 'jpeg' },
  '.webp': { mimes: ['image/webp'], signature: 'webp' },
  '.zip': {
    mimes: ['application/zip', 'application/x-zip-compressed'],
    signature: 'zip',
  },
  '.docx': {
    mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    signature: 'zip',
  },
  '.xlsx': {
    mimes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    signature: 'zip',
  },
  '.pptx': {
    mimes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    signature: 'zip',
  },
  '.doc': { mimes: ['application/msword'], signature: 'ole' },
  '.txt': { mimes: ['text/plain'], signature: 'text' },
  '.md': { mimes: ['text/markdown', 'text/plain'], signature: 'text' },
  '.csv': { mimes: ['text/csv', 'application/vnd.ms-excel', 'text/plain'], signature: 'text' },
  '.json': { mimes: ['application/json', 'text/plain'], signature: 'text' },
};

function getMaxFileSizeBytes() {
  const mb = Number(process.env.MAX_UPLOAD_SIZE_MB || env.maxUploadSizeMb || 10);
  return Math.max(1, mb) * 1024 * 1024;
}

function matchesSignature(buffer, signatureType) {
  if (!buffer || buffer.length === 0) return false;

  switch (signatureType) {
    case 'pdf':
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    case 'png':
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    case 'jpeg':
      return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'webp':
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'zip':
      return (
        buffer.length >= 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        (buffer[2] === 0x03 || buffer[2] === 0x05)
      );
    case 'ole':
      return (
        buffer.length >= 4 &&
        buffer[0] === 0xd0 &&
        buffer[1] === 0xcf &&
        buffer[2] === 0x11 &&
        buffer[3] === 0xe0
      );
    case 'text': {
      // Reject binary / NUL-byte disguised payloads
      const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
      for (let i = 0; i < sample.length; i += 1) {
        if (sample[i] === 0x00) return false;
      }
      return true;
    }
    default:
      return false;
  }
}

function validateUploadedFile(file) {
  if (!file) {
    throw new AppError('Document file is required', 400, 'FILE_REQUIRED');
  }

  const baseName = path.basename(file.originalname || '').trim();
  const ext = path.extname(baseName).toLowerCase();

  if (!ext || DANGEROUS_EXTENSIONS.has(ext) || !ALLOWED_FILE_TYPES[ext]) {
    throw new AppError(
      `Unsupported or restricted file type (${ext || 'unknown'})`,
      400,
      'INVALID_FILE_TYPE'
    );
  }

  const rule = ALLOWED_FILE_TYPES[ext];
  if (!rule.mimes.includes(file.mimetype)) {
    throw new AppError(
      'Uploaded file MIME type does not match allowed file extension',
      400,
      'MIME_MISMATCH'
    );
  }

  if (!matchesSignature(file.buffer, rule.signature)) {
    throw new AppError(
      'File content signature does not match the declared file type',
      400,
      'INVALID_FILE_SIGNATURE'
    );
  }

  if (!file.buffer || file.buffer.length < 1 || file.size > getMaxFileSizeBytes()) {
    throw new AppError('File size is invalid or exceeds upload limit', 400, 'FILE_TOO_LARGE');
  }

  return {
    originalFilename: baseName,
    extension: ext,
    mimeType: rule.mimes[0],
  };
}

function createDocumentUploadMiddleware() {
  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: getMaxFileSizeBytes(),
      files: 1,
    },
  });

  return function handleSingleUpload(req, res, next) {
    uploader.single('file')(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            new AppError(
              `File exceeds maximum size of ${process.env.MAX_UPLOAD_SIZE_MB || env.maxUploadSizeMb || 10}MB`,
              400,
              'FILE_TOO_LARGE'
            )
          );
        }
        return next(new AppError(err.message, 400, 'UPLOAD_ERROR'));
      }
      return next(err);
    });
  };
}

module.exports = {
  DANGEROUS_EXTENSIONS,
  ALLOWED_FILE_TYPES,
  validateUploadedFile,
  createDocumentUploadMiddleware,
};
