import { StudentProfile, Project, InterviewSession, Roadmap } from '../models/index.js';
import { topicPerformance } from './interviewStats.js';

export async function getProfileDoc(userId) {
  return StudentProfile.findOne({ user: userId });
}

/** Everything the AI prompts need about a student, gathered with a small, fixed number of queries. */
export async function buildAIContext(userId) {
  const [profileDoc, projects, topics] = await Promise.all([
    StudentProfile.findOne({ user: userId }).lean(),
    Project.find({ user: userId, status: { $nin: ['dismissed'] } }).select('title status').lean(),
    topicPerformance(userId),
  ]);
  const assessed = topics.filter((t) => t.count >= 1).map((t) => ({ topic: t.topic, avgScore: t.avgScore }));
  return {
    profile: profileDoc || null,
    extras: {
      assessed: assessed.slice(0, 12),
      platformProjects: projects.slice(0, 15),
    },
  };
}

export async function activeRoadmapFor(userId) {
  return Roadmap.findOne({ user: userId, status: { $in: ['active', 'paused'] } }).sort({ status: 1, updatedAt: -1 });
}

export async function sessionsCount(userId) {
  return InterviewSession.countDocuments({ user: userId });
}
