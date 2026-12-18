const mongoose = require('mongoose');

const DOCUMENT_CATEGORIES = [
  'requirements',
  'design',
  'technical',
  'report',
  'contract',
  'other',
];
const STORAGE_PROVIDERS = ['local', 's3'];

const projectDocumentSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Uploader is required'],
    },
    name: {
      type: String,
      required: [true, 'Document name is required'],
      trim: true,
      minlength: [2, 'Document name must be at least 2 characters'],
      maxlength: [150, 'Document name must be at most 150 characters'],
    },
    originalFilename: {
      type: String,
      required: [true, 'Original filename is required'],
      trim: true,
      maxlength: [255, 'Filename must be at most 255 characters'],
    },
    storageKey: {
      type: String,
      required: [true, 'Storage key is required'],
      unique: true,
      trim: true,
    },
    storageProvider: {
      type: String,
      enum: STORAGE_PROVIDERS,
      default: 'local',
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required'],
      trim: true,
    },
    size: {
      type: Number,
      required: [true, 'File size is required'],
      min: [1, 'File cannot be empty'],
    },
    category: {
      type: String,
      enum: DOCUMENT_CATEGORIES,
      default: 'other',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description must be at most 1000 characters'],
      default: '',
    },
    relatedTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    relatedIssue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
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

projectDocumentSchema.index({ project: 1, category: 1, createdAt: -1 });
projectDocumentSchema.index({ relatedTask: 1 });
projectDocumentSchema.index({ relatedIssue: 1 });
projectDocumentSchema.index({ uploadedBy: 1 });

const ProjectDocument = mongoose.model('ProjectDocument', projectDocumentSchema);

module.exports = {
  ProjectDocument,
  DOCUMENT_CATEGORIES,
  STORAGE_PROVIDERS,
};
