const mongoose = require('mongoose');

const MILESTONE_STATUSES = ['upcoming', 'in-progress', 'completed', 'overdue'];

const milestoneSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    name: {
      type: String,
      required: [true, 'Milestone name is required'],
      trim: true,
      minlength: [3, 'Milestone name must be at least 3 characters'],
      maxlength: [120, 'Milestone name must be at most 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1500, 'Description must be at most 1500 characters'],
      default: '',
    },
    startDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      required: [true, 'Milestone due date is required'],
    },
    status: {
      type: String,
      enum: MILESTONE_STATUSES,
      default: 'upcoming',
    },
    linkedTasks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
      },
    ],
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completedAt: {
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

milestoneSchema.index({ project: 1, dueDate: 1 });
milestoneSchema.index({ project: 1, status: 1 });
milestoneSchema.index({ owner: 1, dueDate: 1 });
milestoneSchema.index({ dueDate: 1, status: 1 });

milestoneSchema.pre('validate', function normalizeAndValidateMilestone(next) {
  if (Array.isArray(this.linkedTasks)) {
    const seen = new Set();
    const deduped = [];
    for (const taskId of this.linkedTasks) {
      if (!taskId) continue;
      const key = taskId.toString();
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(taskId);
    }
    this.linkedTasks = deduped;
  }

  if (this.startDate && this.dueDate && this.dueDate < this.startDate) {
    this.invalidate('dueDate', 'Due date cannot be earlier than start date');
  }

  next();
});

const Milestone = mongoose.model('Milestone', milestoneSchema);

module.exports = {
  Milestone,
  MILESTONE_STATUSES,
};
