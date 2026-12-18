const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const rawClientOrigin = (process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || '').trim();

const env = {
  nodeEnv,
  port: parseInt(process.env.PORT || '5000', 10),
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin:
    rawClientOrigin ||
    (nodeEnv === 'production' ? '' : 'http://localhost:5173,http://localhost:5174'),
  authRateLimitWindowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS || String(15 * 60 * 1000), 10),
  authRateLimitMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '20', 10),
  loginMaxFailedAttempts: parseInt(process.env.LOGIN_MAX_FAILED_ATTEMPTS || '5', 10),
  loginLockoutMs: parseInt(process.env.LOGIN_LOCKOUT_MS || String(15 * 60 * 1000), 10),
  bootstrapManagerEmail: (process.env.BOOTSTRAP_MANAGER_EMAIL || '').trim().toLowerCase(),
  storageProvider: (process.env.STORAGE_PROVIDER || 'local').trim().toLowerCase(),
  localUploadDir: process.env.LOCAL_UPLOAD_DIR || '',
  maxUploadSizeMb: parseInt(process.env.MAX_UPLOAD_SIZE_MB || '10', 10),
  s3Bucket: process.env.S3_BUCKET || '',
  s3Region: process.env.S3_REGION || 'us-east-1',
  s3Endpoint: process.env.S3_ENDPOINT || '',
  s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || '',
  s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
  s3SignedUrlExpiresSeconds: parseInt(process.env.S3_SIGNED_URL_EXPIRES_SECONDS || '300', 10),
};

function validateRequiredEnv() {
  const currentNodeEnv = process.env.NODE_ENV || env.nodeEnv;
  const required = ['mongodbUri', 'jwtSecret'];
  const missing = required.filter((key) => !env[key]);

  if (currentNodeEnv === 'production') {
    const prodOrigin = (process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || '').trim();
    if (!prodOrigin) {
      missing.push('CLIENT_URL (or CLIENT_ORIGIN)');
    }
  }

  if (missing.length > 0 && currentNodeEnv !== 'test') {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

module.exports = {
  env,
  validateRequiredEnv,
};
