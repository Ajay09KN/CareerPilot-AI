import crypto from 'node:crypto';
import { z } from 'zod';
import { CareerRecommendation, StudentProfile } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound } from '../utils/AppError.js';
import { plain, pageQuery } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { generateStructured } from '../services/ai/index.js';
import { careerRecommendationPrompt } from '../services/ai/prompts.js';
import { careerRecommendationsSchema } from '../services/ai/schemas.js';
import { expandResourceKeys } from '../services/resourceService.js';
import { buildAIContext } from '../services/context.js';
import { notify } from '../services/notificationService.js';
import { computeGap, practicedSkillCounts } from '../services/skillGapService.js';
import { topicPerformance } from '../services/interviewStats.js';
import { ROLE_BY_ID, ROLES, findRole } from '../data/roles.js';
import { skillKey } from '../data/skillAliases.js';

export const recommendSchema = z.object({
  count: z.coerce.number().int().min(1).max(5).optional().default(3),
  focusRole: plain(80).optional(),
  note: plain(600).optional(),
});

export const compareSchema = z.object({
  roleIds: z.array(z.string().max(40)).min(2).max(4),
});

export const listQuery = pageQuery;

function assertProfileUsable(profile) {
  const has =
    profile &&
    ((profile.skills || []).length || (profile.careerInterests || []).length || profile.targetRole || profile.degree || profile.careerGoals);
  if (!has) {
    throw new AppError(
      'Add a few details to your career profile first (skills, interests, education or a target role) so the advisor can personalise its advice.',
      400,
      'PROFILE_INCOMPLETE'
    );
  }
}

export const recommend = asyncHandler(async (req, res) => {
  const { count, focusRole, note } = req.body;
  const ctx = await buildAIContext(req.userId);
  assertProfileUsable(ctx.profile);

  const { system, prompt, maxTokens } = careerRecommendationPrompt({ profile: ctx.profile, extras: ctx.extras, count, focusRole, interestsNote: note });
  const { data, meta } = await generateStructured({ feature: 'career-recommendations', system, prompt, schema: careerRecommendationsSchema, maxTokens });

  const recommendations = [];
  for (const rec of data.recommendations) {
    const resources = await expandResourceKeys(rec.resourceKeys, 6);
    const { resourceKeys, ...rest } = rec;
    recommendations.push({ ...rest, id: crypto.randomBytes(5).toString('hex'), resources });
  }

  const p = ctx.profile;
  const doc = await CareerRecommendation.create({
    user: req.userId,
    summary: data.summary,
    disclaimer: data.disclaimer || 'This is guidance based on the information you provided. Timelines are estimates and no job outcome is guaranteed.',
    recommendations,
    inputSnapshot: {
      skills: (p.skills || []).map((s) => s.name),
      interests: p.careerInterests || [],
      targetRole: p.targetRole || '',
      studyHoursPerWeek: p.studyHoursPerWeek,
      focusRole: focusRole || null,
    },
    ai: { provider: meta.provider, model: meta.model },
  });

  await notify(req.userId, {
    type: 'ai_recommendation',
    title: 'New career recommendations are ready',
    message: `Top match: ${recommendations[0]?.role}. Open the advisor to see why it may suit you.`,
    link: '/app/advisor',
    dedupeKey: `career:${doc._id}`,
  });
  res.status(201).json({ recommendation: doc.toJSON() });
});

export const listRecommendations = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 10, maxLimit: 30 });
  const [items, total] = await Promise.all([
    CareerRecommendation.find({ user: req.userId }).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit).select('summary createdAt recommendations.role recommendations.id recommendations.fitLevel').lean(),
    CareerRecommendation.countDocuments({ user: req.userId }),
  ]);
  res.json({ items: items.map((i) => ({ ...i, id: String(i._id), _id: undefined })), meta: pageMeta(pg, total) });
});

export const latestRecommendation = asyncHandler(async (req, res) => {
  const doc = await CareerRecommendation.findOne({ user: req.userId }).sort({ createdAt: -1 });
  res.json({ recommendation: doc ? doc.toJSON() : null });
});

export const getRecommendation = asyncHandler(async (req, res) => {
  const doc = await CareerRecommendation.findOne({ _id: req.params.id, user: req.userId });
  if (!doc) throw notFound('Recommendation not found.');
  res.json({ recommendation: doc.toJSON() });
});

export const deleteRecommendation = asyncHandler(async (req, res) => {
  const r = await CareerRecommendation.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Recommendation not found.');
  res.json({ ok: true });
});

const INTEREST_HINTS = {
  frontend: ['web', 'ui', 'design', 'frontend', 'react', 'css'],
  backend: ['backend', 'api', 'server', 'database', 'systems'],
  fullstack: ['web', 'fullstack', 'full-stack', 'startup', 'product'],
  'data-analyst': ['data', 'analytics', 'statistics', 'business', 'visualization'],
  'data-scientist': ['data', 'statistics', 'research', 'science', 'ai'],
  'ml-engineer': ['ai', 'ml', 'machine learning', 'deep learning', 'research', 'data'],
  devops: ['devops', 'automation', 'infrastructure', 'linux', 'cloud'],
  cloud: ['cloud', 'infrastructure', 'aws', 'azure', 'devops'],
  cybersecurity: ['security', 'cyber', 'hacking', 'privacy', 'network'],
  mobile: ['mobile', 'android', 'ios', 'apps', 'flutter'],
};

/** Deterministic comparison from the structured role catalog + the student's profile. No AI call. */
export const compareRoles = asyncHandler(async (req, res) => {
  const roles = [...new Set(req.body.roleIds)].map((id) => findRole(id)).filter(Boolean);
  if (roles.length < 2) throw new AppError('Choose at least two known career paths to compare.', 400, 'VALIDATION_ERROR');

  const [profile, topics, practiced] = await Promise.all([
    StudentProfile.findOne({ user: req.userId }).lean(),
    topicPerformance(req.userId),
    practicedSkillCounts(req.userId),
  ]);
  const interests = (profile?.careerInterests || []).map((s) => s.toLowerCase());
  const hours = profile?.studyHoursPerWeek || 8;

  const items = roles.map((role) => {
    const gap = computeGap({ profile, roleId: role.id, topics, practiced });
    const hints = INTEREST_HINTS[role.id] || [];
    const hits = interests.filter((i) => hints.some((h) => i.includes(h) || h.includes(i)) || skillKey(role.title).includes(skillKey(i)));
    const interestMatch = !interests.length ? 'unknown' : hits.length >= 2 ? 'high' : hits.length === 1 ? 'medium' : 'low';
    // Baseline weeks are catalog estimates for ~8h/week; scale by availability and by what the student already covers.
    const base = (role.typicalWeeks.min + role.typicalWeeks.max) / 2;
    const scaled = base * (8 / hours) * (1 - 0.5 * (gap.coverage / 100));
    return {
      id: role.id,
      title: role.title,
      summary: role.summary,
      difficulty: role.difficulty,
      skillCoverage: gap.coverage,
      counts: gap.counts,
      criticalGaps: gap.skills.filter((s) => s.priority === 'critical' && s.status !== 'have').map((s) => s.name),
      requiredCritical: role.skills.filter((s) => s.priority === 'critical').map((s) => s.name),
      interestMatch,
      estimatedWeeks: { typical: role.typicalWeeks, forYou: Math.max(4, Math.round(scaled)) },
    };
  });
  res.json({
    items,
    notes: [
      'Skill coverage uses your self-reported skills compared with a general entry-level baseline for each role.',
      `"For you" weeks are rough estimates that scale a typical timeline by your ${hours} study hours/week and current coverage. They are not guarantees.`,
    ],
  });
});

export { ROLES, ROLE_BY_ID };
