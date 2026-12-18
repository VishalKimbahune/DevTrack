const mongoose = require('mongoose');

const riskCommentSchema = new mongoose.Schema(
  {
    risk: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectRisk',
      required: [true, 'Risk reference is required'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author is required'],
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [2000, 'Comment must be at most 2000 characters'],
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

riskCommentSchema.index({ risk: 1, createdAt: 1 });

const RiskComment = mongoose.model('RiskComment', riskCommentSchema);

module.exports = {
  RiskComment,
};
