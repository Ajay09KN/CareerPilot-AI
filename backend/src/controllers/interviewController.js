import crypto from 'node:crypto';
import { z } from 'zod';
import { InterviewSession } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound } from '../utils/AppError.js';
import { plain, pageQuery } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { findRole } from '../data/roles.js';
import { generateStructured } from '../services/ai/index.js';
import { interviewQuestionsPrompt, interviewEvaluationPrompt } from '../services/ai/prompts.js';
import { interviewQuestionsSchema, interviewEvaluationSchema } from '../services/ai/schemas.js';
import { buildAIContext } from '../services/context.js';
import { topicPerformance, weakTopicsFrom, WEAK_THRESHOLD } from '../services/interviewStats.js';
import { onInterviewScored } from '../services/automation.js';
import { RESOURCE_CATALOG } from '../data/resources.js';
import { skillKey } from '../data/skillAliases.js';
import { expandResourceKeys } from '../services/resourceService.js';

const count = z.coerce.number().int().min(0).max(8);
export const createSchema = z
  .object({
    role: plain(80, 2),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
    counts: z
      .object({ technical: count, conceptual: count, behavioral: count, coding: count })
      .partial()
      .optional(),
  })
  .transform((v) => ({ ...v, counts: { technical: 3, conceptual: 2, behavioral: 1, coding: 1, ...(v.counts || {}) } }))
  .refine((v) => {
    const n = Object.values(v.counts).reduce((a, b) => a + b, 0);
    return n >= 1 && n <= 12;
  }, 'Choose between 1 and 12 questions in total');

export const answerParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i), qid: z.string().regex(/^q\d{1,2}$/) });
export const answerSchema = z.object({ answer: plain(8000, 5) });
export const listQuery = pageQuery;
const MAX_ATTEMPTS = 5;

/** Hide the rubric until the question has been attempted, so it cannot be copied into the answer. */
function present(session) {
  const j = session.toJSON();
  j.questions = j.questions.map((q) => {
    const answered = (q.attempts || []).length > 0;
    return { ...q, rubric: answered ? q.rubric : undefined, answered, bestScore: answered ? Math.max(...q.attempts.map((a) => a.score)) : null };
  });
  return j;
}

export const createSession = asyncHandler(async (req, res) => {
  const { role: roleInput, difficulty, counts } = req.body;
  const known = findRole(roleInput);
  const role = known ? known.title : roleInput;
  const ctx = await buildAIContext(req.userId);
  const topics = await topicPerformance(req.userId);
  const recent = await InterviewSession.find({ user: req.userId }).sort({ createdAt: -1 }).limit(3).select('questions.topic').lean();
  const asked = [...new Set(recent.flatMap((s) => s.questions.map((q) => q.topic)))].slice(0, 12);

  const { system, prompt, maxTokens } = interviewQuestionsPrompt({ profile: ctx.profile, role, difficulty, counts, weakTopics: weakTopicsFrom(topics).slice(0, 4), askedTopics: asked });
  const { data } = await generateStructured({ feature: 'interview-questions', system, prompt, schema: interviewQuestionsSchema, maxTokens });

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const questions = data.questions.slice(0, total).map((q, i) => ({ ...q, qid: `q${i + 1}`, attempts: [] }));
  const session = await InterviewSession.create({ user: req.userId, role, roleId: known?.id, difficulty, questions });
  res.status(201).json({ session: present(session) });
});

export const listSessions = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 10, maxLimit: 30 });
  const filter = { user: req.userId };
  const [items, total] = await Promise.all([
    InterviewSession.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    InterviewSession.countDocuments(filter),
  ]);
  res.json({
    items: items.map((s) => {
      const j = s.toJSON();
      const answered = j.questions.filter((q) => q.attempts?.length).length;
      return { id: j.id, role: j.role, difficulty: j.difficulty, status: j.status, overallScore: j.overallScore ?? null, weakTopics: j.weakTopics, questionCount: j.questions.length, answered, createdAt: j.createdAt, finishedAt: j.finishedAt };
    }),
    meta: pageMeta(pg, total),
  });
});

export const getSession = asyncHandler(async (req, res) => {
  const s = await InterviewSession.findOne({ _id: req.params.id, user: req.userId });
  if (!s) throw notFound('Session not found.');
  res.json({ session: present(s) });
});

export const answer = asyncHandler(async (req, res) => {
  const s = await InterviewSession.findOne({ _id: req.params.id, user: req.userId });
  if (!s) throw notFound('Session not found.');
  const q = s.questions.find((x) => x.qid === req.params.qid);
  if (!q) throw notFound('Question not found.');
  if (q.attempts.length >= MAX_ATTEMPTS) throw new AppError(`You have used all ${MAX_ATTEMPTS} attempts for this question.`, 400, 'ATTEMPTS_EXHAUSTED');

  const { system, prompt, maxTokens, temperature } = interviewEvaluationPrompt({
    role: s.role,
    difficulty: s.difficulty,
    question: { type: q.type, topic: q.topic, prompt: q.prompt, testCases: q.testCases, rubric: q.rubric },
    answer: req.body.answer,
  });
  const { data } = await generateStructured({ feature: 'interview-evaluation', system, prompt, schema: interviewEvaluationSchema, maxTokens, temperature });

  const attempt = { answer: req.body.answer, ...data, submittedAt: new Date() };
  // Atomic push on the exact question to stay safe if two submissions race.
  const updated = await InterviewSession.findOneAndUpdate(
    { _id: s._id, user: req.userId, 'questions.qid': q.qid },
    { $push: { 'questions.$.attempts': attempt } },
    { new: true }
  );
  const weak = await onInterviewScored(req.userId, { topic: q.topic, score: data.score });
  const fresh = updated.questions.find((x) => x.qid === q.qid);
  res.status(201).json({
    attempt,
    question: { qid: q.qid, rubric: fresh.rubric, attemptsUsed: fresh.attempts.length, attemptsLeft: MAX_ATTEMPTS - fresh.attempts.length },
    topicAverage: weak ? weak.avgScore : null,
    disclaimer: 'Practice feedback only. It does not predict real interview or hiring results.',
  });
});

export const finish = asyncHandler(async (req, res) => {
  const s = await InterviewSession.findOne({ _id: req.params.id, user: req.userId });
  if (!s) throw notFound('Session not found.');
  const answered = s.questions.filter((q) => q.attempts.length);
  if (!answered.length) throw new AppError('Answer at least one question before finishing the session.', 400, 'NO_ANSWERS');
  const best = answered.map((q) => ({ topic: q.topic, score: Math.max(...q.attempts.map((a) => a.score)) }));
  const byTopic = new Map();
  for (const b of best) {
    const cur = byTopic.get(b.topic) || { topic: b.topic, total: 0, count: 0 };
    cur.total += b.score;
    cur.count += 1;
    byTopic.set(b.topic, cur);
  }
  s.topicScores = [...byTopic.values()].map((t) => ({ topic: t.topic, avgScore: Math.round(t.total / t.count), count: t.count }));
  s.weakTopics = s.topicScores.filter((t) => t.avgScore < WEAK_THRESHOLD).map((t) => t.topic);
  s.overallScore = Math.round(best.reduce((a, b) => a + b.score, 0) / best.length);
  s.status = 'completed';
  s.finishedAt = new Date();
  await s.save();
  res.json({ session: present(s) });
});

export const removeSession = asyncHandler(async (req, res) => {
  const r = await InterviewSession.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Session not found.');
  res.json({ ok: true });
});

export const stats = asyncHandler(async (req, res) => {
  const [topics, sessions] = await Promise.all([
    topicPerformance(req.userId),
    InterviewSession.find({ user: req.userId, status: 'completed' }).sort({ finishedAt: -1 }).limit(20).select('role difficulty overallScore finishedAt').lean(),
  ]);
  const weak = topics.filter((t) => t.avgScore < WEAK_THRESHOLD);
  const practice = [];
  for (const t of weak.slice(0, 5)) {
    const k = skillKey(t.topic);
    const hits = RESOURCE_CATALOG.filter((r) => r.technologies.some((x) => k.includes(skillKey(x)) && skillKey(x).length > 2) || skillKey(r.topic) === k).slice(0, 2);
    practice.push({ topic: t.topic, avgScore: t.avgScore, resources: await expandResourceKeys(hits.map((h) => h.key), 2) });
  }
  const history = sessions.reverse().map((s) => ({ id: String(s._id), role: s.role, difficulty: s.difficulty, score: s.overallScore, date: s.finishedAt }));
  res.json({
    topics,
    weakTopics: weak.map((t) => t.topic),
    history,
    practice,
    answers: topics.reduce((a, t) => a + t.count, 0),
    average: topics.length ? Math.round(topics.reduce((a, t) => a + t.avgScore * t.count, 0) / topics.reduce((a, t) => a + t.count, 0)) : null,
    threshold: WEAK_THRESHOLD,
    note: 'Scores come from AI feedback on your written answers. They are practice signals, not a verified assessment.',
  });
});

export { crypto };
