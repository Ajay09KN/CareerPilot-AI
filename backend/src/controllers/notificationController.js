import { z } from 'zod';
import { Notification } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound } from '../utils/AppError.js';
import { pageQuery } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';

export const listQuery = pageQuery.extend({ unread: z.enum(['true', 'false']).optional() });

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 20, maxLimit: 50 });
  const filter = { user: req.userId };
  if (req.query.unread === 'true') filter.read = false;
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.userId, read: false }),
  ]);
  res.json({ items: items.map((n) => n.toJSON()), meta: pageMeta(pg, total), unread });
});

export const unreadCount = asyncHandler(async (req, res) => {
  res.json({ unread: await Notification.countDocuments({ user: req.userId, read: false }) });
});

export const markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: { read: true, readAt: new Date() } }, { new: true });
  if (!n) throw notFound('Notification not found.');
  res.json({ notification: n.toJSON() });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const r = await Notification.updateMany({ user: req.userId, read: false }, { $set: { read: true, readAt: new Date() } });
  res.json({ ok: true, updated: r.modifiedCount });
});

export const remove = asyncHandler(async (req, res) => {
  const r = await Notification.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Notification not found.');
  res.json({ ok: true });
});

export const clearAll = asyncHandler(async (req, res) => {
  const r = await Notification.deleteMany({ user: req.userId, read: true });
  res.json({ ok: true, deleted: r.deletedCount });
});
