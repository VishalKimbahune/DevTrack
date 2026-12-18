const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;
const USER_ROLES = ['MANAGER', 'EMPLOYEE'];
const EMPLOYMENT_STATUSES = ['active', 'inactive', 'on_leave'];
const ACCOUNT_STATUSES = ['invited', 'active', 'inactive'];

function generateEmployeeId() {
  return `EMP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function normalizeUserRole(role) {
  return role === 'MANAGER' ? 'MANAGER' : 'EMPLOYEE';
}

const userSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
      default: null,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'EMPLOYEE',
    },
    profileImageUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Profile image URL must be at most 500 characters'],
      default: '',
    },
    designation: {
      type: String,
      trim: true,
      maxlength: [100, 'Designation must be at most 100 characters'],
      default: '',
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
    reportingManager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    employmentStatus: {
      type: String,
      enum: EMPLOYMENT_STATUSES,
      default: 'active',
    },
    skills: {
      type: [String],
      default: [],
    },
    phoneNumber: {
      type: String,
      trim: true,
      maxlength: [30, 'Phone number must be at most 30 characters'],
      default: '',
    },
    accountStatus: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'active',
    },
    inviteTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    inviteExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },
    failedLoginAttempts: {
      type: Number,
      select: false,
      default: 0,
    },
    lockUntil: {
      type: Date,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.role = normalizeUserRole(ret.role);
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        delete ret.inviteTokenHash;
        delete ret.inviteExpiresAt;
        delete ret.failedLoginAttempts;
        delete ret.lockUntil;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.role = normalizeUserRole(ret.role);
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        delete ret.inviteTokenHash;
        delete ret.inviteExpiresAt;
        delete ret.failedLoginAttempts;
        delete ret.lockUntil;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, employmentStatus: 1 });
userSchema.index({ department: 1, team: 1 });
userSchema.index({ reportingManager: 1 });

userSchema.pre('validate', function ensureEmployeeDefaults(next) {
  if (!this.employeeId) {
    this.employeeId = generateEmployeeId();
  }
  if (this.accountStatus === 'active' && this.isNew && !this.password) {
    this.invalidate('password', 'Password is required for active accounts');
  }
  next();
});

userSchema.pre('save', async function hashPasswordIfModified(next) {
  if (!this.isModified('password') || !this.password) {
    return next();
  }

  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
  return next();
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  if (!this.password || !candidatePassword) {
    return Promise.resolve(false);
  }
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    employeeId: this.employeeId,
    name: this.name,
    email: this.email,
    role: normalizeUserRole(this.role),
    profileImageUrl: this.profileImageUrl || '',
    designation: this.designation || '',
    department: this.department || null,
    team: this.team || null,
    reportingManager: this.reportingManager || null,
    joiningDate: this.joiningDate || null,
    employmentStatus: this.employmentStatus || 'active',
    skills: Array.isArray(this.skills) ? this.skills : [],
    phoneNumber: this.phoneNumber || '',
    accountStatus: this.accountStatus || 'active',
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const User = mongoose.model('User', userSchema);
User.USER_ROLES = USER_ROLES;
User.EMPLOYMENT_STATUSES = EMPLOYMENT_STATUSES;
User.ACCOUNT_STATUSES = ACCOUNT_STATUSES;
User.normalizeUserRole = normalizeUserRole;

module.exports = User;
