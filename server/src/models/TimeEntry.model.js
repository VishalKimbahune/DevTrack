const mongoose = require('mongoose');

const TIME_ENTRY_STATUSES = ['running', 'draft', 'submitted', 'approved', 'rejected'];

const timeEntrySchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employee is required'],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    timesheet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Timesheet',
      required: [true, 'Timesheet reference is required'],
    },
    description: {
      type: String,
      required: [true, 'Work description is required'],
      trim: true,
      minlength: [3, 'Description must be at least 3 characters'],
      maxlength: [500, 'Description must be at most 500 characters'],
    },
    date: {
      type: Date,
      required: [true, 'Entry date is required'],
    },
    startTime: {
      type: Date,
      default: null,
    },
    endTime: {
      type: Date,
      default: null,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: [0, 'Duration cannot be negative'],
      max: [1440, 'Single time entry cannot exceed 24 hours'],
      default: 0,
    },
    billable: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: TIME_ENTRY_STATUSES,
      default: 'draft',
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

timeEntrySchema.index({ employee: 1, date: -1 });
timeEntrySchema.index({ timesheet: 1, date: 1 });
timeEntrySchema.index({ project: 1, date: -1 });
timeEntrySchema.index({ employee: 1, status: 1 });
timeEntrySchema.index({ employee: 1, startTime: 1, endTime: 1 });

timeEntrySchema.pre('validate', function validateEntryFields(next) {
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    this.invalidate('endTime', 'End time must be after start time');
  }
  if (this.status !== 'running' && this.durationMinutes < 1) {
    this.invalidate('durationMinutes', 'Duration must be at least 1 minute');
  }
  next();
});

const TimeEntry = mongoose.model('TimeEntry', timeEntrySchema);

module.exports = {
  TimeEntry,
  TIME_ENTRY_STATUSES,
};
