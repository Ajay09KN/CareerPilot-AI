import { z } from 'zod';
import { SkillGapReport, StudentProfile } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound } from '../utils/AppError.js';
import { pageQuery } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { findRole } from '../data/roles.js';
import { computeGap, gapNeeds, practicedSkillCounts } from '../services/skillGapService.js';
import { topicPerformance } from '../services/interviewStats.js';
import { generateStructured } from '../services/ai/index.js';
import { skillGapPlanPrompt } from '../services/ai/prompts.js';
import { skillGapPlanSchema } from '../services/ai/schemas.js';
import { buildAIContext } from '../services/context.js';
import { expandResourceKeys, resourcesForSkill } from '../services/resourceService.js';
import { evaluateAchievements } from '../services/progressService.js';

export const gapQuery = z.object({ roleId: z.string().max(60).optional() });
export const planSchema = z.object({ roleId: z.string().max(60).optional() });
export const reportsQuery = pageQuery;

async function resolveRole(userId, roleInput) {
  let role = findRole(roleInput);
  let profile = null;
  if (!role) {
    profile = await StudentProfile.findOne({ user: userId }).lean();
    role = findRole(profile?.targetRoleId || profile?.targetRole);
  }
  if (!role) {
    throw new AppError('Choose a target role to analyse your skill gap (set one in your profile or pick it here).', 400, 'ROLE_REQUIRED');
  }
  return role;
}

async function analyse(userId, roleInput) {
  const role = await resolveRole(userId, roleInput);
  const [profile, topics, practiced] = await Promise.all([
    StudentProfile.findOne({ user: userId }).lean(),
    topicPerformance(userId),
    practicedSkillCounts(userId),
  ]);
  const gap = computeGap({ profile, roleId: role.id, topics, practiced });
  return { role, profile, gap };
}

/** Computed instantly from the structured role catalog + the student's skills. No AI involved. */
export const getGap = asyncHandler(async (req, res) => {
  const { gap } = await analyse(req.userId, req.query.roleId);
  const needs = gapNeeds(gap).slice(0, 8);
  const withResources = await Promise.all(
    needs.map(async (s) => ({ skill: s.name, resources: await resourcesForSkill(s.name, 2) }))
  );
  const resourceMap = Object.fromEntries(withResources.map((r) => [r.skill, r.resources]));
  res.json({ gap: { ...gap, skills: gap.skills.map((s) => ({ ...s, resources: resourceMap[s.name] || [] })) } });
});

/** AI-written improvement plan on top of the computed gap. Stored so it can be revisited. */
export const createPlan = asyncHandler(async (req, res) => {
  const { role, gap } = await analyse(req.userId, req.body.roleId);
  const needs = gapNeeds(gap);
  if (!needs.length) {
    throw new AppError(`Based on your self-reported skills you already meet the baseline for ${role.title}. Update your skills or try another role.`, 400, 'NO_GAPS');
  }
  const ctx = await buildAIContext(req.userId);
  const { system, prompt, maxTokens } = skillGapPlanPrompt({
    profile: ctx.profile,
    extras: ctx.extras,
    roleTitle: role.title,
    roleId: role.id,
    gaps: needs.slice(0, 20),
  });
  const { data, meta } = await generateStructured({ feature: 'skill-gap-plan', system, prompt, schema: skillGapPlanSchema, maxTokens });

  const priorities = [];
  for (const p of data.priorities) {
    const { resourceKeys, ...rest } = p;
    priorities.push({ ...rest, resources: await expandResourceKeys(resourceKeys, 4) });
  }
  const report = await SkillGapReport.create({
    user: req.userId,
    role: role.title,
    roleId: role.id,
    coverage: gap.coverage,
    counts: gap.counts,
    plan: { ...data, priorities },
    ai: { provider: meta.provider, model: meta.model },
  });
  await evaluateAchievements(req.userId);
  res.status(201).json({ report: report.toJSON() });
});

export const listReports = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 10, maxLimit: 30 });
  const filter = { user: req.userId };
  const [items, total] = await Promise.all([
    SkillGapReport.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    SkillGapReport.countDocuments(filter),
  ]);
  res.json({ items: items.map((i) => i.toJSON()), meta: pageMeta(pg, total) });
});

export const getReport = asyncHandler(async (req, res) => {
  const r = await SkillGapReport.findOne({ _id: req.params.id, user: req.userId });
  if (!r) throw notFound('Report not found.');
  res.json({ report: r.toJSON() });
});

export const deleteReport = asyncHandler(async (req, res) => {
  const r = await SkillGapReport.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Report not found.');
  res.json({ ok: true });
});
