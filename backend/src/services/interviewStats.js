import { InterviewSession } from '../models/index.js';

/** Topic-wise average of the BEST score per question (so retries are credited, not penalized). */
export async function topicPerformance(userId) {
  const sessions = await InterviewSession.find({ user: userId }).select('questions.topic questions.attempts.score questions.attempts.submittedAt').lean();
  const map = new Map();
  for (const s of sessions) {
    for (const q of s.questions || []) {
      if (!q.attempts?.length) continue;
      const best = Math.max(...q.attempts.map((a) => a.score || 0));
      const last = q.attempts[q.attempts.length - 1].score || 0;
      const key = q.topic.trim().toLowerCase();
      const cur = map.get(key) || { topic: q.topic.trim(), total: 0, count: 0, lastScore: 0 };
      cur.total += best;
      cur.count += 1;
      cur.lastScore = last;
      map.set(key, cur);
    }
  }
  return [...map.values()]
    .map((t) => ({ topic: t.topic, avgScore: Math.round(t.total / t.count), count: t.count }))
    .sort((a, b) => a.avgScore - b.avgScore);
}

export const WEAK_THRESHOLD = 60;

export function weakTopicsFrom(topics, minCount = 1) {
  return topics.filter((t) => t.count >= minCount && t.avgScore < WEAK_THRESHOLD).map((t) => t.topic);
}
