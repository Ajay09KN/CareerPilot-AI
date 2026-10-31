import { z } from 'zod';
import { Suggestion, SavedRecommendation, RoadmapTask, Roadmap } from '../models/index.js';
import { SUGGESTION_TYPES } from '../models/Suggestion.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound } from '../utils/AppError.js';
import { pageQuery } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { generateStructured } from '../services/ai/index.js';
import { weeklyPlanPrompt, progressSummaryPrompt, internshipChecklistPrompt } from '../services/ai/prompts.js';
import { weeklyPlanSchema, progressSummarySchema, internshipChecklistSchema } from '../services/ai/schemas.js';
import { buildAIContext } from '../services/context.js';
import { createSuggestion, getPreferences } from '../services/notificationService.js';
import { addPracticeTaskAfter, addPracticeAtCurrent, interviewPracticeSuggestion } from '../services/automation.js';
import { gatherCounts, weeklyGoalStatus } from '../services/progressService.js';
import { computeReadiness } from '../services/readinessService.js';
import { dateKey } from '../utils/dates.js';

export const listQuery = pageQuery.extend({
  status: z.enum(['new', 'accepted', 'dismissed', 'saved']).optional(),
  type: z.enum(SUGGESTION_TYPES).optional(),
});
export const respondSchema = z.object({ action: z.enum(['accept', 'dismiss', 'save']) });
export const generateSchema = z.object({
  type: z.enum(['weekly_plan', 'progress_summary', 'internship_checklist', 'interview_practice']),
});
export const checklistParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i), index: z.coerce.number().int().min(0).max(60) });
export const checklistBody = z.object({ done: z.boolean() });

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 20, maxLimit: 50 });
  const filter = { user: req.userId };
  filter.status = req.query.status || { $in: ['new', 'saved', 'accepted'] };
  if (req.query.type) filter.type = req.query.type;
  const [items, total, newCount] = await Promise.all([
    Suggestion.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    Suggestion.countDocuments(filter),
    Suggestion.countDocuments({ user: req.userId, status: 'new' }),
  ]);
  res.json({ items: items.map((i) => i.toJSON()), meta: pageMeta(pg, total), newCount });
});

export const respond = asyncHandler(async (req, res) => {
  const s = await Suggestion.findOne({ _id: req.params.id, user: req.userId });
  if (!s) throw notFound('Suggestion not found.');
  const { action } = req.body;
  const result = {};

  if (action === 'accept') {
    const p = s.payload || {};
    if (p.kind === 'add_practice') {
      const task = await RoadmapTask.findOne({ _id: p.taskId, user: req.userId });
      if (task) {
        const added = await addPracticeTaskAfter(req.userId, task, { topic: p.topic || task.title, skills: p.skills || [] });
        result.task = added.toJSON();
        result.redirect = `/app/roadmap/${task.roadmap}`;
      } else {
        result.note = 'The original task no longer exists, so nothing was added.';
      }
    } else if (p.kind === 'add_practice_current') {
      const out = await addPracticeAtCurrent(req.userId, p.topic);
      if (out) {
        result.task = out.task.toJSON();
        result.redirect = `/app/roadmap/${out.roadmapId}`;
      } else result.note = 'You have no active roadmap with unfinished tasks, so nothing was added.';
    } else if (p.kind === 'regenerate') {
      result.redirect = `/app/roadmap/${p.roadmapId}?adapt=1`;
    } else if (s.type === 'next_step' && p.roadmapId) {
      result.redirect = `/app/roadmap/${p.roadmapId}`;
    } else if (p.action === 'generate_projects') {
      result.redirect = '/app/projects?generate=1';
    } else if (s.type === 'skill_gap') {
      result.redirect = '/app/skills';
    } else if (s.type === 'interview_practice') {
      result.redirect = '/app/interview';
    }
    s.status = 'accepted';
  } else if (action === 'dismiss') {
    s.status = 'dismissed';
  } else {
    s.status = 'saved';
    try {
      await SavedRecommendation.create({
        user: req.userId,
        kind: 'suggestion',
        title: s.title,
        summary: s.body,
        sourceId: String(s._id),
        payload: { type: s.type, payload: s.payload },
        fingerprint: `suggestion:${s._id}`,
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  s.resolvedAt = new Date();
  await s.save();
  res.json({ suggestion: s.toJSON(), result });
});

/* ------------------------------ on-demand AI generation ------------------------------ */

async function weeklyPlan(userId) {
  const ctx = await buildAIContext(userId);
  const prefs = await getPreferences(userId);
  const rm = await Roadmap.findOne({ user: userId, status: 'active' }).sort({ updatedAt: -1 });
  if (!rm) throw new AppError('Create a roadmap first, or resume a paused one, to get a weekly plan.', 400, 'NO_ACTIVE_ROADMAP');
  const tasks = await RoadmapTask.find({ roadmap: rm._id, status: { $ne: 'done' } }).sort({ order: 1 }).limit(14);
  if (!tasks.length) throw new AppError('You have no unfinished tasks in this roadmap.', 400, 'NO_TASKS');
  const hours = ctx.profile?.studyHoursPerWeek || prefs.weeklyGoalHours || 6;
  const { system, prompt, maxTokens } = weeklyPlanPrompt({
    profile: ctx.profile,
    roadmapTitle: rm.title,
    tasks: tasks.map((t) => ({ id: String(t._id), title: t.title, estimatedHours: t.estimatedHours, type: t.type, week: t.week })),
    hours,
    preferredStudyTime: prefs.preferredStudyTime,
    today: dateKey(new Date(), prefs.timezone),
  });
  const { data } = await generateStructured({ feature: 'weekly-plan', system, prompt, schema: weeklyPlanSchema, maxTokens });
  const valid = new Set(tasks.map((t) => String(t._id)));
  const titles = new Map(tasks.map((t) => [String(t._id), t.title]));
  // Only real task ids survive; anything else becomes a free-form (non-linked) session.
  for (const d of data.days) for (const s of d.sessions) if (s.taskId && !valid.has(s.taskId)) s.taskId = null;
  const total = data.days.reduce((a, d) => a + d.sessions.reduce((x, s) => x + s.hours, 0), 0);
  return createSuggestion(
    userId,
    {
      type: 'weekly_plan',
      title: `Weekly plan: ${rm.title}`,
      body: data.summary,
      payload: { roadmapId: String(rm._id), plan: data, totalHours: Math.round(total * 10) / 10, availableHours: hours, taskTitles: Object.fromEntries(titles) },
    },
    { force: true }
  );
}

async function progressSummary(userId) {
  const ctx = await buildAIContext(userId);
  const [counts, goals, rms] = await Promise.all([
    gatherCounts(userId),
    weeklyGoalStatus(userId),
    Roadmap.find({ user: userId, status: { $in: ['active', 'completed'] } }).select('title status stats').lean(),
  ]);
  const stats = {
    tasksCompleted: counts.tasksDone,
    hoursLogged: Math.round((counts.minutes / 60) * 10) / 10,
    currentStreakDays: counts.currentStreak,
    longestStreakDays: counts.longestStreak,
    projectsCompleted: counts.projectsDone,
    interviewAnswers: counts.interviewAnswers,
    bestInterviewScore: counts.bestInterviewScore,
    thisWeek: { hours: goals.hours, goalHours: goals.goalHours, tasks: goals.tasks, goalTasks: goals.goalTasks },
    roadmaps: rms.map((r) => ({ title: r.title, status: r.status, done: r.stats?.doneTasks, total: r.stats?.totalTasks })),
  };
  const { system, prompt, maxTokens } = progressSummaryPrompt({ profile: ctx.profile, stats });
  const { data } = await generateStructured({ feature: 'progress-summary', system, prompt, schema: progressSummarySchema, maxTokens });
  return createSuggestion(userId, { type: 'progress_summary', title: data.headline, body: data.currentFocus, payload: { summary: data, stats } }, { force: true });
}

async function internshipChecklist(userId) {
  const ctx = await buildAIContext(userId);
  const readiness = await computeReadiness(userId);
  const snapshot = {
    role: readiness.role?.title,
    score: readiness.score,
    components: readiness.components.map((c) => ({ area: c.label, value: c.value })),
    open: readiness.checklist.filter((c) => !c.done).map((c) => c.text),
  };
  const { system, prompt, maxTokens } = internshipChecklistPrompt({
    profile: ctx.profile,
    extras: ctx.extras,
    roleTitle: readiness.role?.title || ctx.profile?.targetRole || 'an entry-level technology role',
    roleId: readiness.role?.id,
    readiness: snapshot,
  });
  const { data } = await generateStructured({ feature: 'internship-checklist', system, prompt, schema: internshipChecklistSchema, maxTokens });
  return createSuggestion(
    userId,
    {
      type: 'internship_checklist',
      title: 'Internship preparation checklist',
      body: data.summary,
      payload: { items: data.items.map((i) => ({ ...i, done: false })) },
    },
    { force: true }
  );
}

export const generate = asyncHandler(async (req, res) => {
  const { type } = req.body;
  let s;
  if (type === 'weekly_plan') s = await weeklyPlan(req.userId);
  else if (type === 'progress_summary') s = await progressSummary(req.userId);
  else if (type === 'internship_checklist') s = await internshipChecklist(req.userId);
  else {
    const ctx = await buildAIContext(req.userId);
    s = await interviewPracticeSuggestion(req.userId, ctx.profile);
    if (!s) {
      const existing = await Suggestion.findOne({ user: req.userId, type: 'interview_practice' }).sort({ createdAt: -1 });
      if (!existing) throw new AppError('Choose a target role in your profile to get interview topics.', 400, 'ROLE_REQUIRED');
      s = existing;
    }
  }
  res.status(201).json({ suggestion: s.toJSON() });
});

export const toggleChecklist = asyncHandler(async (req, res) => {
  const s = await Suggestion.findOne({ _id: req.params.id, user: req.userId, type: 'internship_checklist' });
  if (!s) throw notFound('Checklist not found.');
  const items = s.payload?.items || [];
  if (!items[req.params.index]) throw notFound('Checklist item not found.');
  items[req.params.index].done = req.body.done;
  s.payload = { ...s.payload, items };
  s.markModified('payload');
  await s.save();
  res.json({ suggestion: s.toJSON() });
});
