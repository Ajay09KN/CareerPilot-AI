import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

const checklistItem = new Schema(
  {
    text: { type: String, required: true },
    category: { type: String, default: 'learning' },
    done: { type: Boolean, default: false },
  },
  { _id: false }
);

/** Internship / job readiness analysis for a pasted job description (or a role baseline). */
const jobSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['job_description', 'role_baseline'], default: 'job_description' },
    title: { type: String, default: '' },
    company: { type: String, default: '' },
    role: { type: String, default: '' },
    roleId: { type: String },
    descriptionChars: Number,
    extracted: {
      mustHave: { type: [String], default: [] },
      niceToHave: { type: [String], default: [] },
      responsibilities: { type: [String], default: [] },
      seniority: { type: String, default: '' },
    },
    // Computed server-side from the profile; never taken from the AI's own claims.
    match: {
      percent: { type: Number, default: 0 },
      matched: { type: [String], default: [] },
      partial: { type: [String], default: [] },
      missing: { type: [String], default: [] },
    },
    checklist: { type: [checklistItem], default: [] },
    portfolioSuggestions: { type: [String], default: [] },
    interviewTopics: { type: [String], default: [] },
    summary: { type: String, default: '' },
  },
  { timestamps: true }
);
jobSchema.index({ user: 1, createdAt: -1 });

export const JobAnalysis = mongoose.models.JobAnalysis || mongoose.model('JobAnalysis', jobSchema);
