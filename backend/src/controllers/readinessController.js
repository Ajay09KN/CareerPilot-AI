import { z } from 'zod';
import { JobAnalysis, StudentProfile } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound } from '../utils/AppError.js';
import { plain, pageQuery } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { findRole } from '../data/roles.js';
import { SAMPLE_JOBS } from '../data/sampleJobs.js';
import { generateStructured } from '../services/ai/index.js';
import { jobDescriptionPrompt } from '../services/ai/prompts.js';
import { jobAnalysisSchema } from '../services/ai/schemas.js';
import { buildAIContext } from '../services/context.js';
import { computeReadiness, matchRequirements } from '../services/readinessService.js';

export const overviewQuery = z.object({ roleId: z.string().max(60).optional() });
export const jobSchema = z.object({
  jobDescription: plain(12000, 80),
  roleId: z.string().max(60).optional(),
});
export const checklistParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i), index: z.coerce.number().int().min(0).max(60) });
export const checklistBody = z.object({ done: z.boolean() });
export const listQuery = pageQuery;

export const overview = asyncHandler(async (req, res) => {
  res.json({ readiness: await computeReadiness(req.userId, req.query.roleId) });
});

export const sampleJobs = asyncHandler(async (_req, res) => {
  res.json({
    notice: 'These are invented SAMPLE descriptions for practice. They are not real openings. CareerPilot AI does not provide live job listings; paste a real description to analyse it.',
    samples: SAMPLE_JOBS,
  });
});

export const analyseJob = asyncHandler(async (req, res) => {
  const ctx = await buildAIContext(req.userId);
  const role = findRole(req.body.roleId || ctx.profile?.targetRoleId || ctx.profile?.targetRole);
  const { system, prompt, maxTokens, temperature } = jobDescriptionPrompt({
    jobDescription: req.body.jobDescription,
    profile: ctx.profile,
    extras: ctx.extras,
    roleTitle: role?.title,
  });
  const { data } = await generateStructured({ feature: 'job-description', system, prompt, schema: jobAnalysisSchema, maxTokens, temperature });
  if (!data.mustHave.length && !data.niceToHave.length) {
    throw new AppError('No technical requirements could be found in that text. Paste the full job description including the requirements section.', 422, 'NO_REQUIREMENTS');
  }
  // The match is computed here from the student's profile, never from the model's own claims.
  const match = matchRequirements(data, ctx.profile);
  const doc = await JobAnalysis.create({
    user: req.userId,
    kind: 'job_description',
    title: data.title,
    company: data.company,
    role: role?.title || '',
    roleId: role?.id,
    descriptionChars: req.body.jobDescription.length,
    extracted: { mustHave: data.mustHave, niceToHave: data.niceToHave, responsibilities: data.responsibilities, seniority: data.seniority },
    match,
    checklist: data.checklist.map((c) => ({ ...c, done: false })),
    portfolioSuggestions: data.portfolioSuggestions,
    interviewTopics: data.interviewTopics,
    summary: data.summary,
  });
  res.status(201).json({ analysis: doc.toJSON(), note: 'Matching uses your self-reported skills. It does not predict whether you would be selected.' });
});

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 10, maxLimit: 30 });
  const filter = { user: req.userId };
  const [items, total] = await Promise.all([
    JobAnalysis.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit).select('title company role match.percent createdAt'),
    JobAnalysis.countDocuments(filter),
  ]);
  res.json({ items: items.map((i) => i.toJSON()), meta: pageMeta(pg, total) });
});

export const get = asyncHandler(async (req, res) => {
  const doc = await JobAnalysis.findOne({ _id: req.params.id, user: req.userId });
  if (!doc) throw notFound('Analysis not found.');
  // Re-evaluate the match against the CURRENT profile so improvements show up immediately.
  const profile = await StudentProfile.findOne({ user: req.userId }).lean();
  const live = matchRequirements(doc.extracted, profile);
  res.json({ analysis: { ...doc.toJSON(), liveMatch: live } });
});

export const toggleChecklist = asyncHandler(async (req, res) => {
  const doc = await JobAnalysis.findOne({ _id: req.params.id, user: req.userId });
  if (!doc) throw notFound('Analysis not found.');
  if (!doc.checklist[req.params.index]) throw notFound('Checklist item not found.');
  doc.checklist[req.params.index].done = req.body.done;
  await doc.save();
  res.json({ analysis: doc.toJSON() });
});

export const remove = asyncHandler(async (req, res) => {
  const r = await JobAnalysis.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Analysis not found.');
  res.json({ ok: true });
});
