import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

const reportSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, required: true },
    roleId: { type: String, required: true },
    coverage: { type: Number, default: 0 },
    counts: { type: Schema.Types.Mixed },
    plan: { type: Schema.Types.Mixed },
    ai: { provider: String, model: String },
  },
  { timestamps: true }
);
reportSchema.index({ user: 1, roleId: 1, createdAt: -1 });

export const SkillGapReport = mongoose.models.SkillGapReport || mongoose.model('SkillGapReport', reportSchema);
