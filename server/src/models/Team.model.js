const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team name is required'],
      trim: true,
      minlength: [2, 'Team name must be at least 2 characters'],
      maxlength: [80, 'Team name must be at most 80 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters'],
      default: '',
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department is required'],
    },
    lead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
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

teamSchema.index({ department: 1, name: 1 }, { unique: true });
teamSchema.index({ members: 1 });

teamSchema.pre('validate', function deduplicateTeamMembers(next) {
  if (Array.isArray(this.members)) {
    const seen = new Set();
    const deduped = [];
    for (const memberId of this.members) {
      if (!memberId) continue;
      const key = memberId.toString();
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(memberId);
    }
    this.members = deduped;
  }
  next();
});

const Team = mongoose.model('Team', teamSchema);

module.exports = {
  Team,
};
