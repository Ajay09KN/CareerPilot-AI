import { z } from 'zod';
import { UserPreferences, User, StudentProfile } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { safeTimeZone } from '../utils/dates.js';
import { getPreferences } from '../services/notificationService.js';

export const prefsSchema = z
  .object({
    theme: z.enum(['dark', 'light']),
    timezone: z.string().max(64).refine((tz) => safeTimeZone(tz) === tz, 'Unknown time zone'),
    notifications: z
      .object({
        milestones: z.boolean(),
        skillGapAlerts: z.boolean(),
        roadmapUpdates: z.boolean(),
        aiRecommendations: z.boolean(),
        weeklyPlans: z.boolean(),
      })
      .partial(),
    automationEnabled: z.boolean(),
    weeklyGoalHours: z.coerce.number().min(1).max(80),
    weeklyGoalTasks: z.coerce.number().int().min(1).max(50),
    preferredStudyTime: z.enum(['morning', 'afternoon', 'evening', 'night', 'flexible']),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const getSettings = asyncHandler(async (req, res) => {
  const [prefs, profile] = await Promise.all([getPreferences(req.userId), StudentProfile.findOne({ user: req.userId }).lean()]);
  res.json({
    user: req.user.toJSON(),
    preferences: prefs.toJSON(),
    profile: profile ? { fullName: profile.fullName, studyHoursPerWeek: profile.studyHoursPerWeek, targetRole: profile.targetRole } : null,
  });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  await getPreferences(req.userId);
  const set = {};
  for (const [k, v] of Object.entries(req.body)) {
    if (k === 'notifications') for (const [nk, nv] of Object.entries(v)) set[`notifications.${nk}`] = nv;
    else set[k] = v;
  }
  const prefs = await UserPreferences.findOneAndUpdate({ user: req.userId }, { $set: set }, { new: true, runValidators: true });
  if (!prefs) throw new AppError('Preferences not found.', 404, 'NOT_FOUND');
  res.json({ preferences: prefs.toJSON() });
});

export { User };
