import './_plugins.js';
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const NOTIFICATION_TYPES = ['milestone', 'skill_gap', 'roadmap', 'ai_recommendation', 'weekly_plan', 'achievement', 'system'];

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, default: '', maxlength: 600 },
    link: { type: String, maxlength: 200 },
    read: { type: Boolean, default: false },
    readAt: Date,
    // Used to avoid duplicate notifications for the same event.
    dedupeKey: { type: String, maxlength: 200 },
  },
  { timestamps: true }
);
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
notificationSchema.index(
  { user: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } }
);

export const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
