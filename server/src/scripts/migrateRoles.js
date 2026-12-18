const crypto = require('crypto');
const { env, validateRequiredEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User.model');

function generateEmployeeId() {
  return `EMP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

/**
 * Migrate legacy user roles ('user', 'admin', etc.) to EMPLOYEE
 * (unless explicitly listed in promoteEmail) and backfill workforce defaults.
 */
async function migrateLegacyUsers({ promoteEmail = '' } = {}) {
  const normalizedPromote = promoteEmail ? promoteEmail.trim().toLowerCase() : '';
  const users = await User.find({}).lean();

  let migratedToEmployee = 0;
  let promotedToManager = 0;
  let backfilledDefaults = 0;

  for (const user of users) {
    const updates = {};

    if (normalizedPromote && user.email === normalizedPromote) {
      if (user.role !== 'MANAGER') {
        updates.role = 'MANAGER';
        promotedToManager += 1;
      }
    } else if (!['MANAGER', 'EMPLOYEE'].includes(user.role)) {
      updates.role = 'EMPLOYEE';
      migratedToEmployee += 1;
    }

    if (!user.employeeId) {
      updates.employeeId = generateEmployeeId();
      backfilledDefaults += 1;
    }
    if (!user.employmentStatus) {
      updates.employmentStatus = 'active';
      backfilledDefaults += 1;
    }
    if (!user.accountStatus) {
      updates.accountStatus = 'active';
      backfilledDefaults += 1;
    }
    if (!user.joiningDate) {
      updates.joiningDate = user.createdAt || new Date();
      backfilledDefaults += 1;
    }

    if (Object.keys(updates).length > 0) {
      await User.updateOne({ _id: user._id }, { $set: updates });
    }
  }

  return {
    totalScanned: users.length,
    migratedToEmployee,
    promotedToManager,
    backfilledDefaults,
  };
}

if (require.main === module) {
  (async () => {
    try {
      validateRequiredEnv();
      await connectDB(env.mongodbUri);
      const summary = await migrateLegacyUsers({
        promoteEmail: process.env.BOOTSTRAP_MANAGER_EMAIL || '',
      });
      console.log('Role migration completed:', JSON.stringify(summary));
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Role migration failed:', err.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}

module.exports = {
  migrateLegacyUsers,
};
