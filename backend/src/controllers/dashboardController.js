import { Roadmap, RoadmapTask, Project, Suggestion, Notification, CareerRecommendation, StudentProfile, Achievement } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { findRole } from '../data/roles.js';
import { describeRoadmap } from '../services/roadmapService.js';
import { gatherCounts, weeklyGoalStatus } from '../services/progressService.js';
import { topicPerformance, weakTopicsFrom } from '../services/interviewStats.js';
import { computeGap, practicedSkillCounts } from '../services/skillGapService.js';
import { computeReadiness } from '../services/readinessService.js';

/** Single aggregated read for the dashboard overview. Every number comes from the database. */
export const overview = asyncHandler(async (req, res) => {
  const userId = req.userId;
  const [profile, active, counts, goals, topics, practiced, careers, projects, suggestions, unread, achievementCount, recentDone] = await Promise.all([
    StudentProfile.findOne({ user: userId }).lean(),
    Roadmap.findOne({ user: userId, status: { $in: ['active', 'paused'] } }).sort({ status: 1, updatedAt: -1 }),
    gatherCounts(userId),
    weeklyGoalStatus(userId),
    topicPerformance(userId),
    practicedSkillCounts(userId),
    CareerRecommendation.findOne({ user: userId }).sort({ createdAt: -1 }).lean(),
    Project.find({ user: userId, status: { $in: ['recommended', 'saved', 'planned', 'in_progress'] } }).sort({ updatedAt: -1 }).limit(4),
    Suggestion.find({ user: userId, status: 'new' }).sort({ createdAt: -1 }).limit(5),
    Notification.countDocuments({ user: userId, read: false }),
    Achievement.countDocuments({ user: userId }),
    RoadmapTask.find({ user: userId, status: 'done' }).sort({ completedAt: -1 }).limit(5).select('title completedAt skills').lean(),
  ]);

  let roadmap = null;
  let upcoming = [];
  if (active) {
    const tasks = await RoadmapTask.find({ roadmap: active._id }).sort({ order: 1 });
    const d = describeRoadmap(active, tasks);
    const { tasks: _omit, stages: _s, ...slim } = d;
    roadmap = { ...slim, stages: d.stages };
    upcoming = tasks.filter((t) => t.status !== 'done').slice(0, 5).map((t) => t.toJSON());
  }

  const role = findRole(profile?.targetRoleId || profile?.targetRole);
  let skills = null;
  if (role) {
    const gap = computeGap({ profile, roleId: role.id, topics, practiced });
    skills = { role: { id: role.id, title: role.title }, coverage: gap.coverage, ...gap.counts, missing: gap.skills.filter((s) => s.status === 'missing').slice(0, 6).map((s) => s.name), improve: gap.skills.filter((s) => s.status === 'improve').slice(0, 6).map((s) => s.name) };
  }
  const readiness = await computeReadiness(userId);

  res.json({
    user: { name: req.user.name, onboardingCompleted: req.user.onboardingCompleted },
    goal: profile ? { targetRole: profile.targetRole || null, studyHoursPerWeek: profile.studyHoursPerWeek, experienceLevel: profile.experienceLevel } : null,
    profileCompleteness: profileCompleteness(profile),
    roadmap,
    upcoming,
    weeklyGoals: goals,
    streak: { current: counts.currentStreak, longest: counts.longestStreak },
    totals: { tasksDone: counts.tasksDone, hours: Math.round((counts.minutes / 60) * 10) / 10, projectsDone: counts.projectsDone, achievements: achievementCount },
    skills,
    careers: careers ? { id: String(careers._id), createdAt: careers.createdAt, items: careers.recommendations.slice(0, 3).map((r) => ({ id: r.id, role: r.role, roleId: r.roleId, fitLevel: r.fitLevel, whyItSuits: String(r.whyItSuits).slice(0, 180) })) } : null,
    projects: projects.map((p) => p.toJSON()),
    suggestions: suggestions.map((s) => s.toJSON()),
    interview: { answers: counts.interviewAnswers, best: counts.bestInterviewScore, avg: topics.length ? Math.round(topics.reduce((a, t) => a + t.avgScore * t.count, 0) / topics.reduce((a, t) => a + t.count, 0)) : null, weakTopics: weakTopicsFrom(topics).slice(0, 4), topicCount: topics.length },
    readiness: { score: readiness.score, label: readiness.label, role: readiness.role },
    recentCompleted: recentDone,
    unreadNotifications: unread,
  });
});

function profileCompleteness(p) {
  if (!p) return { percent: 0, missing: ['Complete your career profile'] };
  const checks = [
    ['Education', Boolean(p.educationLevel || p.degree)],
    ['Skills', (p.skills || []).length > 0],
    ['Career interests', (p.careerInterests || []).length > 0],
    ['Target role', Boolean(p.targetRole)],
    ['Study time', Boolean(p.studyHoursPerWeek)],
    ['Projects or experience', (p.completedProjects || []).length + (p.experience || []).length > 0],
  ];
  return { percent: Math.round((checks.filter((c) => c[1]).length / checks.length) * 100), missing: checks.filter((c) => !c[1]).map((c) => c[0]) };
}
