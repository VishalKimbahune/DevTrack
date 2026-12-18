const mongoose = require('mongoose');

const RISK_TYPES = ['risk', 'blocker'];
const RISK_CATEGORIES = ['technical', 'resource', 'schedule', 'operational', 'external'];
const RISK_PROBABILITIES = ['low', 'medium', 'high'];
const RISK_IMPACTS = ['low', 'medium', 'high', 'critical'];
const RISK_SEVERITIES = ['low', 'medium', 'high', 'critical'];
const RISK_STATUSES = ['open', 'investigating', 'mitigating', 'resolved', 'closed'];

const SEVERITY_MATRIX = {
  low: {
    low: 'low',
    medium: 'low',
    high: 'medium',
    critical: 'high',
  },
  medium: {
    low: 'low',
    medium: 'medium',
    high: 'high',
    critical: 'critical',
  },
  high: {
    low: 'medium',
    medium: 'high',
    high: 'critical',
    critical: 'critical',
  },
};

function computeRiskSeverity(probability = 'medium', impact = 'medium') {
  return SEVERITY_MATRIX[probability]?.[impact] || 'medium';
}

const projectRiskSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [150, 'Title must be at most 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [3000, 'Description must be at most 3000 characters'],
    },
    type: {
      type: String,
      enum: RISK_TYPES,
      default: 'risk',
    },
    category: {
      type: String,
      enum: RISK_CATEGORIES,
      default: 'technical',
    },
    probability: {
      type: String,
      enum: RISK_PROBABILITIES,
      default: 'medium',
    },
    impact: {
      type: String,
      enum: RISK_IMPACTS,
      default: 'medium',
    },
    severity: {
      type: String,
      enum: RISK_SEVERITIES,
      default: 'medium',
    },
    status: {
      type: String,
      enum: RISK_STATUSES,
      default: 'open',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter is required'],
    },
    mitigationPlan: {
      type: String,
      trim: true,
      maxlength: [2000, 'Mitigation plan must be at most 2000 characters'],
      default: '',
    },
    dueDate: {
      type: Date,
      default: null,
    },
    resolvedAt: {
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

projectRiskSchema.index({ project: 1, status: 1, severity: 1 });
projectRiskSchema.index({ project: 1, type: 1, createdAt: -1 });
projectRiskSchema.index({ owner: 1, status: 1 });
projectRiskSchema.index({ dueDate: 1, status: 1 });

projectRiskSchema.pre('validate', function deriveSeverityAndResolution(next) {
  this.severity = computeRiskSeverity(this.probability, this.impact);
  if (['resolved', 'closed'].includes(this.status) && !this.resolvedAt) {
    this.resolvedAt = new Date();
  } else if (!['resolved', 'closed'].includes(this.status) && this.resolvedAt) {
    this.resolvedAt = null;
  }
  next();
});

const ProjectRisk = mongoose.model('ProjectRisk', projectRiskSchema);

module.exports = {
  ProjectRisk,
  RISK_TYPES,
  RISK_CATEGORIES,
  RISK_PROBABILITIES,
  RISK_IMPACTS,
  RISK_SEVERITIES,
  RISK_STATUSES,
  computeRiskSeverity,
};
