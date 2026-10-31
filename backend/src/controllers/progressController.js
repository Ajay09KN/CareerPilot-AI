import { z } from 'zod';
import { Roadmap, RoadmapTask } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { plain } from '../utils/zodCommon.js';
import { normalizeSkill } from '../data/skillAliases.js';
import { gatherCounts, dailySeries, weeklyGoalStatus, listAchievements, recordActivity, evaluateAchievements } from '../services/progressService.js';
import { topicPerformance } from '../services/interviewStats.js';
import { percent } from '../services/roadmapService.js';
import { dateKey, addDays } from '../utils/dates.js';
import { ProgressRecord } from '../models/index.js';

export const seriesQuery = z.object({ days: z.coerce.number().int().min(7).max(180).optional() });
export const logSchema = z.object({
  minutes: z.coerce.number().int().min(1).max(720),
  note: plain(300).optional(),
  skills: z.array(plain(60, 1)).max(10).optional().default([]),
});

export const overview = asyncHandler(async (req, res) => {
  const days = Number(req.query.days) || 30;
  const [counts, series, goals, achievements, topics, roadmaps] = await Promise.all([
    gatherCounts(req.userId),
    dailySeries(req.userId, days),
    weeklyGoalStatus(req.userId),
    listAchievements(req.userId),
    topicPerformance(req.userId),
    Roadmap.find({ user: req.userId, status: { $ne: 'archived' } }).sort({ updatedAt: -1 }).limit(10),
  ]);
  const skillRows = await RoadmapTask.aggregate([
    { $match: { user: req.userId, status: 'done' } },
    { $unwind: '$skills' },
    { $group: { _id: '$skills', tasks: { $sum: 1 } } },
    { $sort: { tasks: -1 } },
    { $limit: 12 },
  ]);
  const recent = await ProgressRecord.find({ user: req.userId }).sort({ date: -1 }).limit(14).select('skills').lean();
  const logged = new Set(recent.flatMap((r) => r.skills || []));
  res.json({
    totals: {
      hours: Math.round((counts.minutes / 60) * 10) / 10,
      tasksDone: counts.tasksDone,
      projectsDone: counts.projectsDone,
      interviewAnswers: counts.interviewAnswers,
      bestInterviewScore: counts.bestInterviewScore,
      activeDays: counts.activeDays.length,
      milestonesReached: achievements.filter((a) => a.earned).length,
    },
    streak: { current: counts.currentStreak, longest: counts.longestStreak },
    weeklyGoals: goals,
    series,
    skillsPracticed: skillRows.map((s) => ({ skill: normalizeSkill(s._id), tasks: s.tasks, recent: logged.has(s._id) })),
    topics,
    roadmaps: roadmaps.map((r) => {
      const j = r.toJSON();
      return { id: j.id, title: j.title, status: j.status, percent: percent(j.stats), ...j.stats };
    }),
    achievements,
  });
});

export const series = asyncHandler(async (req, res) => {
  res.json({ series: await dailySeries(req.userId, Number(req.query.days) || 30) });
});

/** Manual study log for time spent outside roadmap tasks. */
export const log = asyncHandler(async (req, res) => {
  const { minutes, note, skills } = req.body;
  await recordActivity(req.userId, { minutes, skills: skills.map(normalizeSkill), note });
  const achievements = await evaluateAchievements(req.userId);
  res.status(201).json({ ok: true, achievements, weeklyGoals: await weeklyGoalStatus(req.userId) });
});

export const achievementsList = asyncHandler(async (req, res) => {
  res.json({ achievements: await listAchievements(req.userId) });
});

export { dateKey, addDays };
