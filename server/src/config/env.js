const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || 'http://localhost:5173',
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
  const required = ['mongodbUri', 'jwtSecret'];
  const missing = required.filter((key) => !env[key]);

  if (missing.length > 0 && env.nodeEnv !== 'test') {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

module.exports = {
  env,
  validateRequiredEnv,
};
