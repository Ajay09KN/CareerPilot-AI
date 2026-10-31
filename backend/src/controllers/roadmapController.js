import { z } from 'zod';
import { Roadmap, RoadmapTask, CareerRecommendation, ResourceBookmark, Suggestion } from '../models/index.js';
import { TASK_TYPES } from '../models/Roadmap.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound, conflict } from '../utils/AppError.js';
import { plain, objectId } from '../utils/zodCommon.js';
import { findRole } from '../data/roles.js';
import { generateStructured } from '../services/ai/index.js';
import { roadmapPrompt } from '../services/ai/prompts.js';
import { roadmapSchema } from '../services/ai/schemas.js';
import { buildAIContext } from '../services/context.js';
import { flattenAIRoadmap, recomputeStats, describeRoadmap, percent } from '../services/roadmapService.js';
import { applyTaskStatusChange, onStruggle } from '../services/automation.js';
import { notify } from '../services/notificationService.js';
import { evaluateAchievements } from '../services/progressService.js';
import { getPagination, pageMeta } from '../utils/pagination.js';

export const generateSchema = z.object({
  role: plain(80, 2),
  notes: plain(800).optional(),
  recommendationId: objectId('recommendationId').optional(),
  force: z.boolean().optional(),
});

export const regenerateSchema = z.object({
  mode: z.enum(['adapt', 'reset']).default('adapt'),
  notes: plain(800).optional(),
  // Resetting discards completed work, so it must be requested explicitly.
  confirmReset: z.boolean().optional(),
  role: plain(80, 2).optional(),
});

export const patchRoadmapSchema = z
  .object({ status: z.enum(['active', 'paused', 'archived']).optional(), title: plain(160, 2).optional() })
  .refine((v) => v.status || v.title, 'Nothing to update');

export const taskParams = z.object({ taskId: objectId('taskId') });

export const patchTaskSchema = z
  .object({
    status: z.enum(['todo', 'in_progress', 'done']).optional(),
    minutesSpent: z.coerce.number().int().min(0).max(1440).optional(),
    title: plain(200, 2).optional(),
    description: plain(600).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const struggleSchema = z.object({ note: plain(400).optional() });

export const addTaskSchema = z.object({
  title: plain(200, 2),
  description: plain(600).optional().default(''),
  type: z.enum(TASK_TYPES).optional().default('practice'),
  estimatedHours: z.coerce.number().min(0.25).max(40).optional().default(1),
  week: z.coerce.number().int().min(1).max(260).optional(),
});

const mergeStages = (existing, incoming) => {
  const idx = (n) => {
    const i = ['beginner', 'intermediate', 'advanced'].indexOf(String(n).toLowerCase());
    return i === -1 ? 3 : i;
  };
  const map = new Map();
  for (const s of [...existing, ...incoming]) {
    if (!map.has(s.name)) map.set(s.name, { name: s.name, objective: s.objective || '', order: idx(s.name) });
    else if (s.objective) map.get(s.name).objective = s.objective;
  }
  return [...map.values()].sort((a, b) => a.order - b.order);
};

async function ownedRoadmap(userId, id) {
  const rm = await Roadmap.findOne({ _id: id, user: userId });
  if (!rm) throw notFound('Roadmap not found.');
  return rm;
}

export const generate = asyncHandler(async (req, res) => {
  const { role: roleInput, notes, recommendationId, force } = req.body;
  const known = findRole(roleInput);
  const role = known ? known.title : roleInput;
  const roleId = known?.id;

  if (!force && roleId) {
    const existing = await Roadmap.findOne({ user: req.userId, roleId, status: { $in: ['active', 'paused'] } }).select('title').lean();
    if (existing) {
      throw conflict(
        `You already have an in-progress roadmap for ${role} ("${existing.title}"). Adapt it to keep your progress, or create another one anyway.`,
        'ROADMAP_EXISTS'
      );
    }
  }

  const ctx = await buildAIContext(req.userId);
  let recommendation = null;
  if (recommendationId) {
    const rec = await CareerRecommendation.findOne({ _id: recommendationId, user: req.userId }).lean();
    recommendation = rec?.recommendations?.find((r) => r.roleId === roleId || r.role?.toLowerCase() === role.toLowerCase()) || null;
  }

  const { system, prompt, maxTokens, timeoutMs } = roadmapPrompt({ profile: ctx.profile, extras: ctx.extras, role, roleId, notes, recommendation });
  const { data, meta } = await generateStructured({ feature: 'roadmap', system, prompt, schema: roadmapSchema, maxTokens, timeoutMs, temperature: 0.4 });

  const roadmap = new Roadmap({
    user: req.userId,
    title: data.title,
    role,
    roleId,
    summary: data.summary,
    totalWeeks: data.totalWeeks,
    careerRecommendation: recommendationId || undefined,
    generation: { version: 1, mode: 'new', provider: meta.provider, model: meta.model },
  });
  const { docs, stages } = await flattenAIRoadmap(data, { userId: req.userId, roadmapId: roadmap._id });
  roadmap.stages = mergeStages([], stages);
  roadmap.milestones = data.milestones;
  await roadmap.save();
  try {
    await RoadmapTask.insertMany(docs);
  } catch (err) {
    await Roadmap.deleteOne({ _id: roadmap._id });
    await RoadmapTask.deleteMany({ roadmap: roadmap._id });
    throw err;
  }
  await recomputeStats(roadmap._id);

  await notify(req.userId, {
    type: 'roadmap',
    title: 'Your learning roadmap is ready',
    message: `"${roadmap.title}" has ${docs.length} tasks. Start with week 1.`,
    link: `/app/roadmap/${roadmap._id}`,
    dedupeKey: `roadmap-new:${roadmap._id}`,
  });
  await evaluateAchievements(req.userId);

  const fresh = await Roadmap.findById(roadmap._id);
  const tasks = await RoadmapTask.find({ roadmap: roadmap._id }).sort({ order: 1 });
  res.status(201).json({ roadmap: describeRoadmap(fresh, tasks) });
});

export const regenerate = asyncHandler(async (req, res) => {
  const { mode, notes, confirmReset, role: newRole } = req.body;
  const roadmap = await ownedRoadmap(req.userId, req.params.id);
  if (mode === 'reset' && !confirmReset) {
    throw new AppError('Resetting deletes your completed tasks and progress for this roadmap. Confirm to continue.', 400, 'CONFIRM_REQUIRED');
  }

  let role = roadmap.role;
  let roleId = roadmap.roleId;
  if (newRole) {
    const known = findRole(newRole);
    role = known ? known.title : newRole;
    roleId = known?.id;
  }

  const allTasks = await RoadmapTask.find({ roadmap: roadmap._id }).sort({ order: 1 });
  const done = mode === 'adapt' ? allTasks.filter((t) => t.status === 'done') : [];
  const userAdded = mode === 'adapt' ? allTasks.filter((t) => t.addedBy === 'user' && t.status !== 'done') : [];
  const struggling = allTasks.filter((t) => t.struggleCount >= 2 && t.status !== 'done').map((t) => t.topic || t.title);

  const ctx = await buildAIContext(req.userId);
  const composedNotes = [notes, struggling.length ? `The student is struggling with: ${[...new Set(struggling)].join(', ')}. Add consolidation before advancing.` : '']
    .filter(Boolean)
    .join('\n');
  const { system, prompt, maxTokens, timeoutMs } = roadmapPrompt({
    profile: ctx.profile,
    extras: ctx.extras,
    role,
    roleId,
    mode: mode === 'adapt' ? 'adapt' : 'new',
    completedTasks: done.map((t) => t.title).slice(-150),
    notes: composedNotes || undefined,
  });
  // The AI call happens BEFORE anything is changed, so a failure can never cost the student data.
  const { data, meta } = await generateStructured({ feature: 'roadmap-adapt', system, prompt, schema: roadmapSchema, maxTokens, timeoutMs, temperature: 0.4 });

  const keptIds = new Set([...done, ...userAdded].map((t) => String(t._id)));
  const maxDoneWeek = done.reduce((m, t) => Math.max(m, t.week), 0);
  const maxKeptOrder = [...done, ...userAdded].reduce((m, t) => Math.max(m, t.order), -1);
  const { docs, stages } = await flattenAIRoadmap(data, {
    userId: req.userId,
    roadmapId: roadmap._id,
    weekOffset: maxDoneWeek,
    orderBase: Math.floor(maxKeptOrder) + 1,
  });
  const inserted = await RoadmapTask.insertMany(docs);

  try {
    const toDelete = allTasks.filter((t) => !keptIds.has(String(t._id))).map((t) => t._id);
    if (toDelete.length) await RoadmapTask.deleteMany({ _id: { $in: toDelete }, roadmap: roadmap._id });
  } catch (err) {
    // Roll back the newly inserted tasks so we never end up with duplicates.
    await RoadmapTask.deleteMany({ _id: { $in: inserted.map((t) => t._id) } });
    throw err;
  }

  if (mode === 'reset') {
    await ResourceBookmark.updateMany({ user: req.userId }, { $unset: { task: 1 } });
    await Suggestion.deleteMany({ user: req.userId, 'payload.roadmapId': String(roadmap._id), status: 'new' });
  }
  roadmap.title = data.title || roadmap.title;
  roadmap.role = role;
  roadmap.roleId = roleId;
  roadmap.summary = data.summary;
  roadmap.stages = mergeStages(mode === 'adapt' ? roadmap.stages.map((s) => ({ name: s.name, objective: s.objective })) : [], stages);
  roadmap.milestones = data.milestones.map((m) => ({ ...m, afterWeek: m.afterWeek + maxDoneWeek }));
  roadmap.status = 'active';
  roadmap.completedAt = undefined;
  roadmap.pausedAt = undefined;
  roadmap.generation = {
    version: (roadmap.generation?.version || 1) + 1,
    mode,
    provider: meta.provider,
    model: meta.model,
    notes: data.adaptationNotes || composedNotes || '',
  };
  if (mode === 'reset') roadmap.startedAt = new Date();
  await roadmap.save();
  await recomputeStats(roadmap._id);

  await notify(req.userId, {
    type: 'roadmap',
    title: mode === 'adapt' ? 'Roadmap adapted' : 'Roadmap regenerated',
    message: mode === 'adapt' ? `Your plan was updated. ${done.length} completed task${done.length === 1 ? ' was' : 's were'} kept.` : 'A fresh roadmap replaced the previous one.',
    link: `/app/roadmap/${roadmap._id}`,
    dedupeKey: `roadmap-regen:${roadmap._id}:${roadmap.generation.version}`,
  });

  const fresh = await Roadmap.findById(roadmap._id);
  const tasks = await RoadmapTask.find({ roadmap: roadmap._id }).sort({ order: 1 });
  res.json({ roadmap: describeRoadmap(fresh, tasks), kept: done.length });
});

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 20, maxLimit: 50 });
  const filter = { user: req.userId };
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Roadmap.find(filter).sort({ updatedAt: -1 }).skip(pg.skip).limit(pg.limit),
    Roadmap.countDocuments(filter),
  ]);
  res.json({
    items: items.map((r) => {
      const j = r.toJSON();
      return { ...j, progress: { percent: percent(j.stats), ...j.stats } };
    }),
    meta: pageMeta(pg, total),
  });
});

export const get = asyncHandler(async (req, res) => {
  const roadmap = await ownedRoadmap(req.userId, req.params.id);
  const tasks = await RoadmapTask.find({ roadmap: roadmap._id }).sort({ order: 1 });
  res.json({ roadmap: describeRoadmap(roadmap, tasks) });
});

export const patch = asyncHandler(async (req, res) => {
  const roadmap = await ownedRoadmap(req.userId, req.params.id);
  const { status, title } = req.body;
  if (title) roadmap.title = title;
  if (status) {
    if (roadmap.status === 'completed' && status !== 'archived') throw new AppError('This roadmap is already completed.', 400, 'ALREADY_COMPLETED');
    roadmap.status = status;
    roadmap.pausedAt = status === 'paused' ? new Date() : undefined;
  }
  await roadmap.save();
  res.json({ roadmap: roadmap.toJSON() });
});

export const remove = asyncHandler(async (req, res) => {
  const roadmap = await ownedRoadmap(req.userId, req.params.id);
  await RoadmapTask.deleteMany({ roadmap: roadmap._id });
  await ResourceBookmark.updateMany({ user: req.userId }, { $unset: { task: 1 } });
  await Suggestion.deleteMany({ user: req.userId, 'payload.roadmapId': String(roadmap._id) });
  await roadmap.deleteOne();
  res.json({ ok: true });
});

async function ownedTask(userId, id) {
  const task = await RoadmapTask.findOne({ _id: id, user: userId });
  if (!task) throw notFound('Task not found.');
  return task;
}

export const patchTask = asyncHandler(async (req, res) => {
  const task = await ownedTask(req.userId, req.params.taskId);
  const { status, minutesSpent, title, description } = req.body;
  if (title) task.title = title;
  if (description !== undefined) task.description = description;
  let achievements = [];
  if (status && status !== task.status) {
    const out = await applyTaskStatusChange(req.userId, task, status, minutesSpent);
    achievements = out.achievements || [];
  } else {
    if (minutesSpent !== undefined && task.status === 'done') task.minutesSpent = minutesSpent;
    await task.save();
  }
  const roadmap = (await Roadmap.findById(task.roadmap)).toJSON();
  res.json({
    task: (await RoadmapTask.findById(task._id)).toJSON(),
    roadmap: { id: roadmap.id, status: roadmap.status, progress: { percent: percent(roadmap.stats), ...roadmap.stats } },
    achievements,
  });
});

export const reportStruggle = asyncHandler(async (req, res) => {
  const task = await ownedTask(req.userId, req.params.taskId);
  const out = await onStruggle(req.userId, task, req.body.note);
  res.json({ task: task.toJSON(), struggleCount: out.count, suggestion: out.suggestion ? out.suggestion.toJSON() : null });
});

export const addTask = asyncHandler(async (req, res) => {
  const roadmap = await ownedRoadmap(req.userId, req.params.id);
  const last = await RoadmapTask.findOne({ roadmap: roadmap._id }).sort({ order: -1 }).select('order stage stageOrder week').lean();
  const next = await RoadmapTask.findOne({ roadmap: roadmap._id, status: { $ne: 'done' } }).sort({ order: 1 }).select('week stage stageOrder').lean();
  const anchor = next || last;
  const task = await RoadmapTask.create({
    roadmap: roadmap._id,
    user: req.userId,
    stage: anchor?.stage || 'Beginner',
    stageOrder: anchor?.stageOrder || 0,
    week: req.body.week || anchor?.week || 1,
    title: req.body.title,
    description: req.body.description,
    type: req.body.type,
    estimatedHours: req.body.estimatedHours,
    order: (last?.order ?? -1) + 1,
    addedBy: 'user',
  });
  await recomputeStats(roadmap._id);
  res.status(201).json({ task: task.toJSON() });
});

export const removeTask = asyncHandler(async (req, res) => {
  const task = await ownedTask(req.userId, req.params.taskId);
  await ResourceBookmark.updateMany({ user: req.userId, task: task._id }, { $unset: { task: 1 } });
  await task.deleteOne();
  await recomputeStats(task.roadmap);
  res.json({ ok: true });
});
