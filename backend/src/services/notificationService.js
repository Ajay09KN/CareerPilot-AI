import { Notification, UserPreferences, Suggestion } from '../models/index.js';

const TYPE_TO_PREF = {
  milestone: 'milestones',
  achievement: 'milestones',
  skill_gap: 'skillGapAlerts',
  roadmap: 'roadmapUpdates',
  ai_recommendation: 'aiRecommendations',
  weekly_plan: 'weeklyPlans',
};

export async function getPreferences(userId) {
  let prefs = await UserPreferences.findOne({ user: userId });
  if (!prefs) {
    try {
      prefs = await UserPreferences.create({ user: userId });
    } catch (err) {
      if (err?.code === 11000) prefs = await UserPreferences.findOne({ user: userId });
      else throw err;
    }
  }
  return prefs;
}

/**
 * Creates a notification unless the user disabled that category or an identical event
 * (same dedupeKey) was already notified. Returns the notification or null.
 */
export async function notify(userId, { type, title, message = '', link, dedupeKey }) {
  const prefs = await getPreferences(userId);
  const prefKey = TYPE_TO_PREF[type];
  if (prefKey && prefs.notifications?.[prefKey] === false) return null;
  try {
    return await Notification.create({ user: userId, type, title, message, link, dedupeKey });
  } catch (err) {
    if (err?.code === 11000) return null; // already notified for this event
    throw err;
  }
}

/**
 * Creates an event-driven suggestion (accept / dismiss / save later) unless automation is switched
 * off or the same event already produced one. Explicit user requests pass `force: true`.
 */
export async function createSuggestion(userId, data, { force = false } = {}) {
  if (!force) {
    const prefs = await getPreferences(userId);
    if (prefs.automationEnabled === false) return null;
  }
  try {
    return await Suggestion.create({ user: userId, source: force ? 'user_request' : 'event', ...data });
  } catch (err) {
    if (err?.code === 11000) return null;
    throw err;
  }
}
