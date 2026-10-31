import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const RESOURCE_TYPES = ['documentation', 'tutorial', 'video', 'practice', 'challenge', 'article', 'course', 'project'];
export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];

const resourceSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    type: { type: String, enum: RESOURCE_TYPES, required: true },
    difficulty: { type: String, enum: DIFFICULTIES, default: 'beginner' },
    topic: { type: String, required: true, trim: true },
    technologies: { type: [String], default: [] },
    roles: { type: [String], default: [] },
    description: { type: String, default: '' },
    provider: { type: String, default: '' },
    // Pricing is deliberately not stored: it has not been verified for any entry.
    verification: {
      status: { type: String, enum: ['unverified', 'ok', 'broken'], default: 'unverified' },
      checkedAt: { type: Date },
      httpStatus: { type: Number },
    },
  },
  { timestamps: true }
);

resourceSchema.index({ title: 'text', description: 'text', technologies: 'text' });
resourceSchema.index({ topic: 1, difficulty: 1 });
resourceSchema.index({ technologies: 1 });
resourceSchema.index({ roles: 1 });

const bookmarkSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resource: { type: Schema.Types.ObjectId, ref: 'Resource', required: true },
    task: { type: Schema.Types.ObjectId, ref: 'RoadmapTask' },
    note: { type: String, maxlength: 500, trim: true },
  },
  { timestamps: true }
);
bookmarkSchema.index({ user: 1, resource: 1 }, { unique: true });

export const Resource = mongoose.models.Resource || mongoose.model('Resource', resourceSchema);
export const ResourceBookmark =
  mongoose.models.ResourceBookmark || mongoose.model('ResourceBookmark', bookmarkSchema);
