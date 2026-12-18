const mongoose = require('mongoose');

const TIMESHEET_STATUSES = ['draft', 'submitted', 'approved', 'rejected'];

const timesheetSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employee is required'],
    },
    weekStartDate: {
      type: Date,
      required: [true, 'Week start date is required'],
    },
    weekEndDate: {
      type: Date,
      required: [true, 'Week end date is required'],
    },
    entries: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TimeEntry',
      },
    ],
    totalMinutes: {
      type: Number,
      default: 0,
      min: [0, 'Total minutes cannot be negative'],
    },
    status: {
      type: String,
      enum: TIMESHEET_STATUSES,
      default: 'draft',
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: [500, 'Review comment must be at most 500 characters'],
      default: '',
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

timesheetSchema.index({ employee: 1, weekStartDate: 1 }, { unique: true });
timesheetSchema.index({ status: 1, weekStartDate: -1 });

const Timesheet = mongoose.model('Timesheet', timesheetSchema);

module.exports = {
  Timesheet,
  TIMESHEET_STATUSES,
};
