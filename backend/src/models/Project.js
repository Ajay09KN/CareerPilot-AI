import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const PROJECT_STATUSES = ['recommended', 'saved', 'planned', 'in_progress', 'completed', 'dismissed'];

const projectSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    problemStatement: { type: String, default: '' },
    overview: { type: String, default: '' },
    difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    technologies: { type: [String], default: [] },
    skills: { type: [String], default: [] },
    features: { type: [String], default: [] },
    implementationSteps: { type: [String], default: [] },
    estimatedHours: { type: Number, default: 10 },
    advancedFeatures: { type: [String], default: [] },
    portfolioValue: { type: String, default: '' },
    resources: {
      type: [new Schema({ key: String, title: String, url: String }, { _id: false })],
      default: [],
    },
    reason: { type: String, default: '' },
    status: { type: String, enum: PROJECT_STATUSES, default: 'recommended' },
    roleId: { type: String },
    repoUrl: { type: String, trim: true, maxlength: 300 },
    notes: { type: String, trim: true, maxlength: 1000 },
    startedAt: Date,
    completedAt: Date,
  },
  { timestamps: true }
);
projectSchema.index({ user: 1, status: 1, createdAt: -1 });

export const Project = mongoose.models.Project || mongoose.model('Project', projectSchema);
