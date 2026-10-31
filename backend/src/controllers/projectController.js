import { z } from 'zod';
import { Project, StudentProfile, Roadmap, RoadmapTask } from '../models/index.js';
import { PROJECT_STATUSES } from '../models/Project.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound } from '../utils/AppError.js';
import { plain, pageQuery, httpUrl } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { findRole } from '../data/roles.js';
import { generateStructured } from '../services/ai/index.js';
import { projectRecommendationPrompt } from '../services/ai/prompts.js';
import { projectsSchema } from '../services/ai/schemas.js';
import { buildAIContext } from '../services/context.js';
import { expandResourceKeys } from '../services/resourceService.js';
import { recordActivity, evaluateAchievements } from '../services/progressService.js';
import { notify } from '../services/notificationService.js';

export const recommendSchema = z.object({
  count: z.coerce.number().int().min(1).max(6).optional().default(4),
  focus: plain(300).optional(),
  roleId: z.string().max(60).optional(),
});

export const listQuery = pageQuery.extend({
  status: z.enum(PROJECT_STATUSES).optional(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
});

export const patchSchema = z
  .object({
    status: z.enum(PROJECT_STATUSES).optional(),
    repoUrl: z.union([httpUrl, z.literal('')]).optional(),
    notes: plain(1000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const recommend = asyncHandler(async (req, res) => {
  const { count, focus } = req.body;
  const ctx = await buildAIContext(req.userId);
  if (!ctx.profile) throw new AppError('Complete your career profile first so project ideas fit your level.', 400, 'PROFILE_INCOMPLETE');
  const role = findRole(req.body.roleId || ctx.profile.targetRoleId || ctx.profile.targetRole);

  const [existing, activeRoadmap] = await Promise.all([
    Project.find({ user: req.userId }).select('title status').lean(),
    Roadmap.findOne({ user: req.userId, status: 'active' }).sort({ updatedAt: -1 }).lean(),
  ]);
  let stageHint;
  if (activeRoadmap) {
    const next = await RoadmapTask.findOne({ roadmap: activeRoadmap._id, status: { $ne: 'done' } }).sort({ order: 1 }).lean();
    stageHint = `"${activeRoadmap.title}", ${activeRoadmap.stats?.doneTasks || 0}/${activeRoadmap.stats?.totalTasks || 0} tasks done${next ? `, currently in ${next.stage} stage (week ${next.week}: ${next.title})` : ''}`;
  }
  const completedTitles = [
    ...existing.filter((p) => p.status === 'completed').map((p) => p.title),
    ...(ctx.profile.completedProjects || []).map((p) => p.title),
  ];

  const { system, prompt, maxTokens } = projectRecommendationPrompt({
    profile: ctx.profile,
    extras: ctx.extras,
    roleTitle: role?.title || ctx.profile.targetRole,
    roleId: role?.id,
    count,
    existingTitles: existing.map((p) => p.title),
    completedTitles,
    stageHint,
    focus,
  });
  const { data } = await generateStructured({ feature: 'projects', system, prompt, schema: projectsSchema, maxTokens });

  const docs = [];
  for (const p of data.projects) {
    const { resourceKeys, ...rest } = p;
    const resources = (await expandResourceKeys(resourceKeys, 4)).map((r) => ({ key: r.key, title: r.title, url: r.url }));
    docs.push({ ...rest, resources, user: req.userId, roleId: role?.id, status: 'recommended' });
  }
  const projects = await Project.insertMany(docs);
  res.status(201).json({ projects: projects.map((p) => p.toJSON()) });
});

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 20, maxLimit: 50 });
  const filter = { user: req.userId, status: { $ne: 'dismissed' } };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.difficulty) filter.difficulty = req.query.difficulty;
  const [items, total, counts] = await Promise.all([
    Project.find(filter).sort({ updatedAt: -1 }).skip(pg.skip).limit(pg.limit),
    Project.countDocuments(filter),
    Project.aggregate([{ $match: { user: req.userId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  res.json({
    items: items.map((i) => i.toJSON()),
    meta: pageMeta(pg, total),
    counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
  });
});

export const get = asyncHandler(async (req, res) => {
  const p = await Project.findOne({ _id: req.params.id, user: req.userId });
  if (!p) throw notFound('Project not found.');
  res.json({ project: p.toJSON() });
});

export const patch = asyncHandler(async (req, res) => {
  const p = await Project.findOne({ _id: req.params.id, user: req.userId });
  if (!p) throw notFound('Project not found.');
  const { status, repoUrl, notes } = req.body;
  let achievements = [];
  if (repoUrl !== undefined) p.repoUrl = repoUrl;
  if (notes !== undefined) p.notes = notes;
  if (status && status !== p.status) {
    const was = p.status;
    p.status = status;
    if (status === 'in_progress' && !p.startedAt) p.startedAt = new Date();
    if (status === 'completed') {
      p.completedAt = new Date();
      if (!p.startedAt) p.startedAt = p.completedAt;
    } else if (was === 'completed') {
      p.completedAt = undefined;
    }
    await p.save();
    if (status === 'completed' && was !== 'completed') {
      await recordActivity(req.userId, { projects: 1, skills: p.skills });
      await notify(req.userId, {
        type: 'milestone',
        title: `Project completed: ${p.title}`,
        message: 'Nice work. Add it to your resume and portfolio, and ask for harder project ideas.',
        link: '/app/projects',
        dedupeKey: `project-done:${p._id}`,
      });
      achievements = await evaluateAchievements(req.userId);
    } else if (was === 'completed') {
      await recordActivity(req.userId, { projects: -1 });
    }
  } else {
    await p.save();
  }
  res.json({ project: p.toJSON(), achievements });
});

export const remove = asyncHandler(async (req, res) => {
  const p = await Project.findOne({ _id: req.params.id, user: req.userId });
  if (!p) throw notFound('Project not found.');
  // Completed projects are kept in history as "dismissed" so counts/achievements stay honest.
  if (p.status === 'completed') throw new AppError('Completed projects cannot be deleted. Change the status first if you want to remove it.', 400, 'COMPLETED_PROTECTED');
  await p.deleteOne();
  res.json({ ok: true });
});

export { StudentProfile };
