import crypto from 'node:crypto';
import { z } from 'zod';
import { SavedRecommendation } from '../models/index.js';
import { SAVED_KINDS } from '../models/SavedRecommendation.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound, conflict } from '../utils/AppError.js';
import { plain, pageQuery } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';

export const listQuery = pageQuery.extend({ kind: z.enum(SAVED_KINDS).optional() });
export const createSchema = z.object({
  kind: z.enum(SAVED_KINDS),
  title: plain(200, 1),
  summary: plain(1500).optional().default(''),
  sourceId: plain(80).optional(),
  payload: z.record(z.any()).optional(),
  note: plain(500).optional(),
});
export const noteSchema = z.object({ note: plain(500) });

const fingerprint = (userId, kind, title, sourceId) =>
  crypto.createHash('sha1').update(`${kind}|${sourceId || title.toLowerCase()}`).digest('hex');

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 20, maxLimit: 50 });
  const filter = { user: req.userId };
  if (req.query.kind) filter.kind = req.query.kind;
  const [items, total] = await Promise.all([
    SavedRecommendation.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    SavedRecommendation.countDocuments(filter),
  ]);
  res.json({ items: items.map((i) => i.toJSON()), meta: pageMeta(pg, total) });
});

export const create = asyncHandler(async (req, res) => {
  const { kind, title, summary, sourceId, payload, note } = req.body;
  const size = JSON.stringify(payload || {}).length;
  if (size > 60000) throw conflict('That item is too large to save.', 'PAYLOAD_TOO_LARGE');
  try {
    const doc = await SavedRecommendation.create({ user: req.userId, kind, title, summary, sourceId, payload, note, fingerprint: fingerprint(req.userId, kind, title, sourceId) });
    res.status(201).json({ saved: doc.toJSON() });
  } catch (err) {
    if (err?.code === 11000) throw conflict('You have already saved this.', 'ALREADY_SAVED');
    throw err;
  }
});

export const updateNote = asyncHandler(async (req, res) => {
  const doc = await SavedRecommendation.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: { note: req.body.note } }, { new: true });
  if (!doc) throw notFound('Saved item not found.');
  res.json({ saved: doc.toJSON() });
});

export const remove = asyncHandler(async (req, res) => {
  const r = await SavedRecommendation.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Saved item not found.');
  res.json({ ok: true });
});
