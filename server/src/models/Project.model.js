const mongoose = require('mongoose');

const PROJECT_STATUSES = ['planning', 'active', 'on-hold', 'completed'];

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [3, 'Project name must be at least 3 characters'],
      maxlength: [100, 'Project name must be at most 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description must be at most 1000 characters'],
      default: '',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project owner is required'],
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    status: {
      type: String,
      enum: {
        values: PROJECT_STATUSES,
        message: 'Status must be planning, active, on-hold, or completed',
      },
      default: 'planning',
    },
    startDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        if (ret._id) {
          ret.id = ret._id.toString();
          delete ret._id;
        }
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        if (ret._id) {
          ret.id = ret._id.toString();
          delete ret._id;
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectSchema.index({ owner: 1, status: 1, createdAt: -1 });
projectSchema.index({ members: 1, status: 1, createdAt: -1 });
projectSchema.index({ name: 1 });

projectSchema.pre('validate', function normalizeAndValidateProject(next) {
  if (Array.isArray(this.members)) {
    const ownerId = this.owner ? this.owner.toString() : null;
    const seen = new Set();
    const deduped = [];

    for (const memberId of this.members) {
      if (!memberId) continue;
      const key = memberId.toString();
      if (ownerId && key === ownerId) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(memberId);
    }

    this.members = deduped;
  }

  if (this.startDate && this.dueDate && this.dueDate < this.startDate) {
    this.invalidate('dueDate', 'Due date cannot be earlier than start date');
  }

  next();
});

const Project = mongoose.model('Project', projectSchema);

module.exports = {
  Project,
  PROJECT_STATUSES,
};
