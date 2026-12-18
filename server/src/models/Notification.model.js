const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'project_assigned',
  'task_assigned',
  'task_due_soon',
  'task_overdue',
  'issue_reported',
  'issue_assigned',
  'issue_status_updated',
  'milestone_approaching',
  'milestone_overdue',
  'risk_assigned',
  'critical_risk_reported',
  'blocker_escalated',
  'document_uploaded',
  'timesheet_submitted',
  'timesheet_approved',
  'timesheet_rejected',
  'employee_invited',
];

const RESOURCE_TYPES = [
  'project',
  'task',
  'issue',
  'employee',
  'team',
  'department',
  'timesheet',
  'milestone',
  'risk',
  'document',
];

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Notification recipient is required'],
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: [true, 'Notification type is required'],
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
      maxlength: 140,
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true,
      maxlength: 500,
    },
    resourceType: {
      type: String,
      enum: RESOURCE_TYPES,
      default: 'project',
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    link: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    dedupeKey: {
      type: String,
      trim: true,
      maxlength: 200,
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

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, dedupeKey: 1 }, { sparse: true });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = {
  Notification,
  NOTIFICATION_TYPES,
  RESOURCE_TYPES,
};
