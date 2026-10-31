import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

const prefsSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    timezone: { type: String, default: 'UTC', maxlength: 64 },
    notifications: {
      milestones: { type: Boolean, default: true },
      skillGapAlerts: { type: Boolean, default: true },
      roadmapUpdates: { type: Boolean, default: true },
      aiRecommendations: { type: Boolean, default: true },
      weeklyPlans: { type: Boolean, default: true },
    },
    // Master switch for event-driven AI suggestions. Explicit user requests always work.
    automationEnabled: { type: Boolean, default: true },
    weeklyGoalHours: { type: Number, min: 1, max: 80, default: 6 },
    weeklyGoalTasks: { type: Number, min: 1, max: 50, default: 5 },
    preferredStudyTime: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'night', 'flexible'],
      default: 'flexible',
    },
  },
  { timestamps: true }
);

export const UserPreferences =
  mongoose.models.UserPreferences || mongoose.model('UserPreferences', prefsSchema);
