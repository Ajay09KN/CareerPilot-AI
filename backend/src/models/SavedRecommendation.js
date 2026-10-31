import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const SAVED_KINDS = ['career', 'project', 'resource', 'suggestion', 'roadmap', 'other'];

const savedSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: SAVED_KINDS, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    summary: { type: String, default: '', maxlength: 1500 },
    payload: { type: Schema.Types.Mixed },
    sourceId: { type: String, maxlength: 80 },
    // Prevents saving the same thing twice.
    fingerprint: { type: String, required: true },
    note: { type: String, maxlength: 500, trim: true },
  },
  { timestamps: true }
);
savedSchema.index({ user: 1, fingerprint: 1 }, { unique: true });
savedSchema.index({ user: 1, kind: 1, createdAt: -1 });

export const SavedRecommendation =
  mongoose.models.SavedRecommendation || mongoose.model('SavedRecommendation', savedSchema);
