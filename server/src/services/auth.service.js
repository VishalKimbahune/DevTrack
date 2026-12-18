const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const { Activity } = require('../models/Activity.model');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');

function getJwtConfig() {
  const secret = process.env.JWT_SECRET || env.jwtSecret;
  const expiresIn = process.env.JWT_EXPIRES_IN || env.jwtExpiresIn || '7d';

  if (!secret) {
    throw new AppError('JWT secret is not configured', 500, 'AUTH_CONFIG_ERROR');
  }

  return { secret, expiresIn };
}

function generateToken(user) {
  const { secret, expiresIn } = getJwtConfig();
  const safeRole = User.normalizeUserRole(user.role);

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: safeRole,
    },
    secret,
    { expiresIn }
  );
}

function hashInviteToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

async function resolveBootstrapRole(normalizedEmail) {
  const configuredEmail = (process.env.BOOTSTRAP_MANAGER_EMAIL || env.bootstrapManagerEmail || '')
    .trim()
    .toLowerCase();

  if (!configuredEmail || configuredEmail !== normalizedEmail) {
    return 'EMPLOYEE';
  }

  const existingManagerCount = await User.countDocuments({ role: 'MANAGER' });
  return existingManagerCount === 0 ? 'MANAGER' : 'EMPLOYEE';
}

async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_ALREADY_EXISTS');
  }

  const assignedRole = await resolveBootstrapRole(normalizedEmail);

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: assignedRole,
    accountStatus: 'active',
    employmentStatus: 'active',
  });

  const token = generateToken(user);

  return {
    token,
    user: user.toSafeObject(),
  };
}

async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.accountStatus === 'invited') {
    throw new AppError(
      'Your account has not been activated yet. Use your invitation link to set a password.',
      403,
      'ACCOUNT_NOT_ACTIVATED'
    );
  }

  if (user.accountStatus === 'inactive' || user.employmentStatus === 'inactive') {
    throw new AppError('Your account is inactive. Please contact a manager.', 403, 'ACCOUNT_INACTIVE');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const token = generateToken(user);

  return {
    token,
    user: user.toSafeObject(),
  };
}

async function activateAccount({ token, password }) {
  const tokenHash = hashInviteToken(token);
  const user = await User.findOne({
    inviteTokenHash: tokenHash,
    accountStatus: 'invited',
    inviteExpiresAt: { $gt: new Date() },
  }).select('+inviteTokenHash +inviteExpiresAt +password');

  if (!user) {
    throw new AppError('Invalid or expired invitation token', 400, 'INVALID_INVITE_TOKEN');
  }

  user.password = password;
  user.accountStatus = 'active';
  user.employmentStatus = 'active';
  user.inviteTokenHash = null;
  user.inviteExpiresAt = null;
  await user.save();

  await Activity.record({
    userId: user._id,
    entityType: 'employee',
    entityId: user._id,
    action: 'ACCOUNT_ACTIVATED',
    description: `Activated employee account "${user.name}" (${user.employeeId})`,
    metadata: { employeeId: user.employeeId },
  });

  const authToken = generateToken(user);

  return {
    token: authToken,
    user: user.toSafeObject(),
  };
}

async function getCurrentUser(userId) {
  const user = await User.findById(userId)
    .populate('department', 'name status')
    .populate('team', 'name')
    .populate('reportingManager', 'name email designation employeeId');

  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  return user.toSafeObject();
}

module.exports = {
  getJwtConfig,
  generateToken,
  hashInviteToken,
  registerUser,
  loginUser,
  activateAccount,
  getCurrentUser,
};
