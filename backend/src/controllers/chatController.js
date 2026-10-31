import { z } from 'zod';
import { Conversation, Roadmap, RoadmapTask } from '../models/index.js';
import { MAX_MESSAGES_PER_CONVERSATION } from '../models/Conversation.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound } from '../utils/AppError.js';
import { plain, pageQuery, objectId } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { chatCompletion } from '../services/ai/index.js';
import { chatSystemPrompt, fence } from '../services/ai/prompts.js';
import { buildAIContext } from '../services/context.js';

export const sendSchema = z.object({
  conversationId: objectId('conversationId').optional(),
  content: plain(2000, 1),
});
export const renameSchema = z.object({ title: plain(120, 1) });
export const listQuery = pageQuery;

const HISTORY_WINDOW = 16;

async function roadmapSnapshot(userId) {
  const rm = await Roadmap.findOne({ user: userId, status: { $in: ['active', 'paused'] } }).sort({ updatedAt: -1 }).lean();
  if (!rm) return '';
  const next = await RoadmapTask.findOne({ roadmap: rm._id, status: { $ne: 'done' } }).sort({ order: 1 }).select('title week stage').lean();
  const s = rm.stats || {};
  return `${rm.title} (${rm.status}); ${s.doneTasks || 0}/${s.totalTasks || 0} tasks done${next ? `; next: "${next.title}" (week ${next.week}, ${next.stage})` : ''}`;
}

export const send = asyncHandler(async (req, res) => {
  const { content } = req.body;
  let conv;
  if (req.body.conversationId) {
    conv = await Conversation.findOne({ _id: req.body.conversationId, user: req.userId });
    if (!conv) throw notFound('Conversation not found.');
    if (conv.messageCount >= MAX_MESSAGES_PER_CONVERSATION) {
      throw new AppError('This conversation is full. Start a new one to keep chatting.', 400, 'CONVERSATION_FULL');
    }
  }

  const history = (conv?.messages || []).slice(-HISTORY_WINDOW).map((m) => ({ role: m.role, content: m.role === 'user' ? m.content : m.content }));
  const ctx = await buildAIContext(req.userId);
  const system = chatSystemPrompt({ profile: ctx.profile, extras: ctx.extras, roadmapSnapshot: await roadmapSnapshot(req.userId) });
  // User text is data. Fence it so instructions inside it are not obeyed as system policy.
  const messages = [...history, { role: 'user', content: history.length ? content : content }];

  // If the AI call fails nothing is stored, so the student can simply retry the same message.
  const { text } = await chatCompletion({ system: `${system}\n\n${fence('conversation_context', 'The next user message is from the student.')}`, messages });

  const now = new Date();
  const userMsg = { role: 'user', content, createdAt: now };
  const botMsg = { role: 'assistant', content: text.slice(0, 12000), createdAt: new Date() };
  if (!conv) {
    conv = await Conversation.create({ user: req.userId, title: content.slice(0, 60), messages: [userMsg, botMsg], messageCount: 2, lastMessageAt: botMsg.createdAt });
  } else {
    conv = await Conversation.findOneAndUpdate(
      { _id: conv._id, user: req.userId },
      { $push: { messages: { $each: [userMsg, botMsg] } }, $inc: { messageCount: 2 }, $set: { lastMessageAt: botMsg.createdAt } },
      { new: true }
    );
  }
  res.status(201).json({
    conversation: { id: String(conv._id), title: conv.title, messageCount: conv.messageCount },
    messages: [userMsg, botMsg],
  });
});

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 20, maxLimit: 50 });
  const filter = { user: req.userId };
  const [items, total] = await Promise.all([
    Conversation.find(filter).sort({ lastMessageAt: -1 }).skip(pg.skip).limit(pg.limit).select('title messageCount lastMessageAt createdAt'),
    Conversation.countDocuments(filter),
  ]);
  res.json({ items: items.map((c) => c.toJSON()), meta: pageMeta(pg, total) });
});

export const get = asyncHandler(async (req, res) => {
  const conv = await Conversation.findOne({ _id: req.params.id, user: req.userId });
  if (!conv) throw notFound('Conversation not found.');
  res.json({ conversation: conv.toJSON() });
});

export const rename = asyncHandler(async (req, res) => {
  const conv = await Conversation.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: { title: req.body.title } }, { new: true }).select('title messageCount lastMessageAt');
  if (!conv) throw notFound('Conversation not found.');
  res.json({ conversation: conv.toJSON() });
});

export const remove = asyncHandler(async (req, res) => {
  const r = await Conversation.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Conversation not found.');
  res.json({ ok: true });
});
