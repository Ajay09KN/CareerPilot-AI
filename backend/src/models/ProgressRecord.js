import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

/** One document per user per calendar day (in the user's time zone). */
const progressSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    minutes: { type: Number, default: 0, min: 0 },
    tasksCompleted: { type: Number, default: 0, min: 0 },
    projectsCompleted: { type: Number, default: 0, min: 0 },
    interviewAnswers: { type: Number, default: 0, min: 0 },
    skills: { type: [String], default: [] },
    notes: {
      type: [new Schema({ text: String, minutes: Number, at: { type: Date, default: Date.now } }, { _id: false })],
      default: [],
    },
  },
  { timestamps: true }
);
progressSchema.index({ user: 1, date: 1 }, { unique: true });

const achievementSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    key: { type: String, required: true },
    earnedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);
achievementSchema.index({ user: 1, key: 1 }, { unique: true });

export const ProgressRecord = mongoose.models.ProgressRecord || mongoose.model('ProgressRecord', progressSchema);
export const Achievement = mongoose.models.Achievement || mongoose.model('Achievement', achievementSchema);
