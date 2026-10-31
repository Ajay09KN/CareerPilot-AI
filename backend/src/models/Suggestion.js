import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const SUGGESTION_TYPES = [
  'next_step',
  'skill_gap',
  'roadmap_adaptation',
  'weekly_plan',
  'project',
  'interview_practice',
  'progress_summary',
  'internship_checklist',
];

/** AI / automation suggestions that the student can accept, dismiss or save. */
const suggestionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: SUGGESTION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 200 },
    body: { type: String, default: '', maxlength: 2000 },
    payload: { type: Schema.Types.Mixed },
    status: { type: String, enum: ['new', 'accepted', 'dismissed', 'saved'], default: 'new' },
    source: { type: String, enum: ['event', 'user_request'], default: 'event' },
    dedupeKey: { type: String, maxlength: 200 },
    resolvedAt: Date,
  },
  { timestamps: true }
);
suggestionSchema.index({ user: 1, status: 1, createdAt: -1 });
suggestionSchema.index(
  { user: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } }
);

export const Suggestion = mongoose.models.Suggestion || mongoose.model('Suggestion', suggestionSchema);
