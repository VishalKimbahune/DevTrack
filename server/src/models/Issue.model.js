const mongoose = require('mongoose');

const ISSUE_TYPES = ['bug', 'feature', 'improvement'];
const ISSUE_SEVERITIES = ['low', 'medium', 'high', 'critical'];
const ISSUE_STATUSES = ['open', 'in-progress', 'resolved', 'closed'];

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Issue title is required'],
      trim: true,
      minlength: [3, 'Issue title must be at least 3 characters'],
      maxlength: [150, 'Issue title must be at most 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
      minlength: [1, 'Issue description is required'],
      maxlength: [3000, 'Description must be at most 3000 characters'],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Issue reporter is required'],
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: {
        values: ISSUE_TYPES,
        message: 'Type must be bug, feature, or improvement',
      },
      default: 'bug',
    },
    severity: {
      type: String,
      enum: {
        values: ISSUE_SEVERITIES,
        message: 'Severity must be low, medium, high, or critical',
      },
      default: 'medium',
    },
    status: {
      type: String,
      enum: {
        values: ISSUE_STATUSES,
        message: 'Status must be open, in-progress, resolved, or closed',
      },
      default: 'open',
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
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

issueSchema.index({ project: 1, status: 1, createdAt: -1 });
issueSchema.index({ project: 1, severity: 1, status: 1 });
issueSchema.index({ project: 1, assignee: 1, status: 1 });
issueSchema.index({ project: 1, reporter: 1 });
issueSchema.index({ assignee: 1, status: 1 });

const Issue = mongoose.model('Issue', issueSchema);

module.exports = {
  Issue,
  ISSUE_TYPES,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
};
