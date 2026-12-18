const { env, validateRequiredEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User.model');

/**
 * Secure one-time manager bootstrap.
 * Reads target email/name/password from parameters or environment variables;
 * never hardcodes credentials.
 */
async function bootstrapFirstManager({ email, password, name } = {}) {
  const targetEmail = (email || process.env.BOOTSTRAP_MANAGER_EMAIL || '').trim().toLowerCase();
  if (!targetEmail) {
    throw new Error('BOOTSTRAP_MANAGER_EMAIL is required to bootstrap a manager.');
  }

  const existingUser = await User.findOne({ email: targetEmail });
  if (existingUser) {
    if (existingUser.role === 'MANAGER') {
      return { action: 'already_manager', user: existingUser.toSafeObject() };
    }

    const existingManagerCount = await User.countDocuments({ role: 'MANAGER' });
    if (existingManagerCount > 0) {
      throw new Error(
        'A MANAGER account already exists. Promote additional managers via the authenticated manager API.'
      );
    }

    existingUser.role = 'MANAGER';
    existingUser.accountStatus = 'active';
    existingUser.employmentStatus = 'active';
    await existingUser.save();
    return { action: 'promoted', user: existingUser.toSafeObject() };
  }

  const existingManagerCount = await User.countDocuments({ role: 'MANAGER' });
  if (existingManagerCount > 0) {
    throw new Error(
      'A MANAGER account already exists. Promote additional managers via the authenticated manager API.'
    );
  }

  const initialPassword = password || process.env.BOOTSTRAP_MANAGER_PASSWORD || '';
  const initialName = (name || process.env.BOOTSTRAP_MANAGER_NAME || 'Workspace Manager').trim();

  if (!initialPassword || initialPassword.length < 8) {
    throw new Error(
      'BOOTSTRAP_MANAGER_PASSWORD (at least 8 characters) is required when creating a new manager account.'
    );
  }

  const manager = await User.create({
    name: initialName,
    email: targetEmail,
    password: initialPassword,
    role: 'MANAGER',
    designation: 'Engineering Manager',
    accountStatus: 'active',
    employmentStatus: 'active',
  });

  return { action: 'created', user: manager.toSafeObject() };
}

if (require.main === module) {
  (async () => {
    try {
      validateRequiredEnv();
      await connectDB(env.mongodbUri);
      const result = await bootstrapFirstManager();
      console.log(`Manager bootstrap ${result.action}:`, result.user.email);
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Manager bootstrap failed:', err.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}

module.exports = {
  bootstrapFirstManager,
};
