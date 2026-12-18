const mongoose = require('mongoose');

const ACTIVITY_ENTITY_TYPES = [
  'project',
  'task',
  'issue',
  'employee',
  'department',
  'team',
  'timesheet',
  'milestone',
  'risk',
  'document',
];

const activitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Activity user is required'],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    entityType: {
      type: String,
      enum: ACTIVITY_ENTITY_TYPES,
      required: [true, 'Entity type is required'],
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Entity ID is required'],
    },
    action: {
      type: String,
      required: [true, 'Action code is required'],
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 300,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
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

activitySchema.index({ project: 1, createdAt: -1 });
activitySchema.index({ user: 1, createdAt: -1 });
activitySchema.index({ entityType: 1, createdAt: -1 });
activitySchema.index({ createdAt: -1 });

activitySchema.statics.record = async function recordActivity({
  userId,
  projectId = null,
  entityType,
  entityId,
  action,
  description,
  metadata = {},
}) {
  return this.create({
    user: userId,
    project: projectId,
    entityType,
    entityId,
    action,
    description,
    metadata,
  });
};

const Activity = mongoose.model('Activity', activitySchema);

module.exports = {
  Activity,
  ACTIVITY_ENTITY_TYPES,
};
