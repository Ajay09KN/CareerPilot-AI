import { z } from 'zod';
import { Resource, ResourceBookmark, RoadmapTask } from '../models/index.js';
import { RESOURCE_TYPES, DIFFICULTIES } from '../models/Resource.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound } from '../utils/AppError.js';
import { plain, pageQuery, objectId } from '../utils/zodCommon.js';
import { escapeRegex } from '../utils/sanitize.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { resourceToClient } from '../services/resourceService.js';
import { RESOURCE_CATALOG } from '../data/resources.js';
import { ROLES } from '../data/roles.js';

export const listQuery = pageQuery.extend({
  q: z.string().max(80).optional(),
  type: z.enum(RESOURCE_TYPES).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  topic: z.string().max(80).optional(),
  role: z.string().max(40).optional(),
  technology: z.string().max(60).optional(),
  bookmarked: z.enum(['true', 'false']).optional(),
});

export const bookmarkSchema = z.object({
  taskId: objectId('taskId').optional(),
  note: plain(500).optional(),
});

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 24, maxLimit: 60 });
  const { q, type, difficulty, topic, role, technology, bookmarked } = req.query;
  const filter = {};
  if (type) filter.type = type;
  if (difficulty) filter.difficulty = difficulty;
  if (topic) filter.topic = topic;
  if (role) filter.roles = role;
  if (technology) filter.technologies = technology;
  if (q?.trim()) {
    const rx = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { technologies: rx }, { topic: rx }];
  }

  const bookmarks = await ResourceBookmark.find({ user: req.userId }).lean();
  const bmMap = new Map(bookmarks.map((b) => [String(b.resource), b]));
  if (bookmarked === 'true') filter._id = { $in: bookmarks.map((b) => b.resource) };

  const [items, total] = await Promise.all([
    Resource.find(filter).sort({ title: 1 }).skip(pg.skip).limit(pg.limit).lean(),
    Resource.countDocuments(filter),
  ]);
  res.json({
    items: items.map((r) => {
      const b = bmMap.get(String(r._id));
      return { ...resourceToClient(r), roles: r.roles, bookmarked: Boolean(b), bookmarkNote: b?.note || '', taskId: b?.task ? String(b.task) : null };
    }),
    meta: pageMeta(pg, total),
  });
});

/** Filter options (counted from the built-in catalog, so it is instant). */
export const facets = asyncHandler(async (_req, res) => {
  const count = (arr) => {
    const m = new Map();
    for (const v of arr) m.set(v, (m.get(v) || 0) + 1);
    return [...m.entries()].map(([value, n]) => ({ value, count: n })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  };
  res.json({
    types: count(RESOURCE_CATALOG.map((r) => r.type)),
    difficulties: DIFFICULTIES.map((d) => ({ value: d, count: RESOURCE_CATALOG.filter((r) => r.difficulty === d).length })),
    topics: count(RESOURCE_CATALOG.map((r) => r.topic)),
    technologies: count(RESOURCE_CATALOG.flatMap((r) => r.technologies)).slice(0, 60),
    roles: ROLES.map((r) => ({ value: r.id, label: r.title, count: RESOURCE_CATALOG.filter((x) => x.roles.includes(r.id)).length })),
    total: RESOURCE_CATALOG.length,
    notice: 'Links point to official or well-known sites. Link checks have not been run unless a resource shows "verified". Pricing is not verified for any resource, so check each site for current terms.',
  });
});

export const bookmarks = asyncHandler(async (req, res) => {
  const items = await ResourceBookmark.find({ user: req.userId }).sort({ createdAt: -1 }).populate('resource').populate({ path: 'task', select: 'title roadmap' }).lean();
  res.json({
    items: items
      .filter((b) => b.resource)
      .map((b) => ({
        ...resourceToClient(b.resource),
        bookmarked: true,
        bookmarkNote: b.note || '',
        task: b.task ? { id: String(b.task._id), title: b.task.title, roadmapId: String(b.task.roadmap) } : null,
      })),
  });
});

async function detachFromTask(userId, taskId, resourceId) {
  if (!taskId) return;
  await RoadmapTask.updateOne({ _id: taskId, user: userId }, { $pull: { resources: { resource: resourceId, source: 'user' } } });
}

/** Bookmark a resource and optionally attach it to a roadmap task. Calling again updates the note/task. */
export const bookmark = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw notFound('Resource not found.');
  const { taskId, note } = req.body;

  let task = null;
  if (taskId) {
    task = await RoadmapTask.findOne({ _id: taskId, user: req.userId });
    if (!task) throw notFound('Task not found.');
  }
  const existing = await ResourceBookmark.findOne({ user: req.userId, resource: resource._id });
  if (existing?.task && String(existing.task) !== String(taskId || '')) await detachFromTask(req.userId, existing.task, resource._id);

  const set = {};
  if (note !== undefined) set.note = note;
  const update = { $set: set, $setOnInsert: { user: req.userId, resource: resource._id } };
  if (taskId) set.task = task._id;
  const doc = await ResourceBookmark.findOneAndUpdate({ user: req.userId, resource: resource._id }, update, { upsert: true, new: true });

  if (task && !task.resources.some((r) => r.key === resource.key)) {
    task.resources.push({ key: resource.key, title: resource.title, url: resource.url, source: 'user', resource: resource._id });
    await task.save();
  }
  res.status(201).json({ bookmark: doc.toJSON() });
});

export const unbookmark = asyncHandler(async (req, res) => {
  const b = await ResourceBookmark.findOneAndDelete({ user: req.userId, resource: req.params.id });
  if (b?.task) await detachFromTask(req.userId, b.task, b.resource);
  res.json({ ok: true });
});
