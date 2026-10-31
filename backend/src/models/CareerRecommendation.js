import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * One document = one AI generation containing several recommended roles.
 * Each recommendation is validated against a zod schema before it is stored (see services/ai/schemas.js),
 * and carries a stable `id` so the UI can save/compare/roadmap-generate it individually.
 */
const careerRecommendationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    summary: { type: String, default: '' },
    disclaimer: { type: String, default: '' },
    recommendations: { type: [Schema.Types.Mixed], default: [] },
    inputSnapshot: { type: Schema.Types.Mixed },
    ai: { provider: String, model: String },
  },
  { timestamps: true }
);
careerRecommendationSchema.index({ user: 1, createdAt: -1 });

export const CareerRecommendation =
  mongoose.models.CareerRecommendation || mongoose.model('CareerRecommendation', careerRecommendationSchema);
