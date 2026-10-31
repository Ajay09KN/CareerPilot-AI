import multer from 'multer';
import { z } from 'zod';
import { ResumeAnalysis } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, notFound } from '../utils/AppError.js';
import { plain, pageQuery, httpUrl } from '../utils/zodCommon.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { cleanText } from '../utils/sanitize.js';
import { fetchPublicPage } from '../utils/safeFetch.js';
import { findRole } from '../data/roles.js';
import { generateStructured } from '../services/ai/index.js';
import { resumePrompt, portfolioPrompt } from '../services/ai/prompts.js';
import { resumeAnalysisSchema, portfolioAnalysisSchema } from '../services/ai/schemas.js';
import { buildAIContext } from '../services/context.js';
import { evaluateAchievements } from '../services/progressService.js';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TEXT = 20000;

export const upload = multer({
  storage: multer.memoryStorage(), // never written to disk
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 5, fieldSize: 2000 },
  fileFilter: (_req, file, cb) => {
    const okType = ['application/pdf', 'text/plain'].includes(file.mimetype);
    const okName = /\.(pdf|txt)$/i.test(file.originalname || '');
    if (!okType || !okName) return cb(new AppError('Only PDF or plain-text (.txt) resumes are supported.', 415, 'UNSUPPORTED_FILE'));
    return cb(null, true);
  },
});

export const roleBody = z.object({ role: plain(80, 2) });
export const textSchema = z.object({ role: plain(80, 2), text: plain(MAX_TEXT, 150) });
export const portfolioSchema = z
  .object({ role: plain(80, 2), url: httpUrl.optional(), details: plain(6000).optional() })
  .refine((v) => v.url || (v.details && v.details.length >= 40), 'Provide a portfolio URL or at least a short description of your projects.');
export const listQuery = pageQuery.extend({ kind: z.enum(['resume', 'portfolio']).optional() });
export const reanalyzeSchema = roleBody;

async function extractText(file) {
  const buf = file.buffer;
  if (/\.txt$/i.test(file.originalname)) {
    if (buf.includes(0)) throw new AppError('That file does not look like plain text.', 415, 'UNSUPPORTED_FILE');
    return buf.toString('utf8');
  }
  if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new AppError('That file is not a valid PDF.', 415, 'UNSUPPORTED_FILE');
  let pdfParse;
  try {
    ({ default: pdfParse } = await import('pdf-parse/lib/pdf-parse.js'));
  } catch {
    throw new AppError('PDF reading is unavailable on the server.', 503, 'PDF_UNAVAILABLE');
  }
  try {
    const out = await Promise.race([
      pdfParse(buf, { max: 6 }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('pdf-timeout')), 15000)),
    ]);
    return out.text || '';
  } catch {
    throw new AppError('The PDF could not be read. It may be corrupted or password-protected. Try exporting it again, or paste the text instead.', 422, 'PDF_UNREADABLE');
  }
}

async function runResumeAnalysis({ userId, role, text, meta }) {
  const known = findRole(role);
  const roleTitle = known ? known.title : role;
  const ctx = await buildAIContext(userId);
  const { system, prompt, maxTokens, temperature } = resumePrompt({ resumeText: text, role: roleTitle, roleId: known?.id, profile: ctx.profile });
  const { data } = await generateStructured({ feature: 'resume', system, prompt, schema: resumeAnalysisSchema, maxTokens, temperature });
  return { data, roleTitle, roleId: known?.id, meta };
}

export const analyzeUpload = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Attach your resume as a PDF or .txt file.', 400, 'FILE_REQUIRED');
  const parsed = roleBody.safeParse(req.body || {});
  if (!parsed.success) throw new AppError('Choose the role you are targeting.', 400, 'VALIDATION_ERROR');

  const raw = await extractText(req.file);
  const text = cleanText(raw.replace(/\r/g, '\n'), MAX_TEXT).replace(/\n{3,}/g, '\n\n');
  if (text.length < 150) {
    throw new AppError('Not enough readable text was found. Scanned or image-only PDFs are not supported; export a text-based PDF or paste your resume text.', 422, 'NO_TEXT');
  }
  const { data, roleTitle, roleId } = await runResumeAnalysis({ userId: req.userId, role: parsed.data.role, text });
  const doc = await ResumeAnalysis.create({
    user: req.userId,
    kind: 'resume',
    role: roleTitle,
    roleId,
    fileName: String(req.file.originalname).replace(/[^\w.\- ]/g, '_').slice(0, 120),
    fileSize: req.file.size,
    text,
    textChars: text.length,
    score: data.score,
    analysis: data,
  });
  await evaluateAchievements(req.userId);
  res.status(201).json({ analysis: doc.toJSON() });
});

export const analyzeText = asyncHandler(async (req, res) => {
  const text = cleanText(req.body.text, MAX_TEXT);
  const { data, roleTitle, roleId } = await runResumeAnalysis({ userId: req.userId, role: req.body.role, text });
  const doc = await ResumeAnalysis.create({ user: req.userId, kind: 'resume', role: roleTitle, roleId, fileName: 'Pasted text', fileSize: text.length, text, textChars: text.length, score: data.score, analysis: data });
  await evaluateAchievements(req.userId);
  res.status(201).json({ analysis: doc.toJSON() });
});

export const reanalyze = asyncHandler(async (req, res) => {
  const prev = await ResumeAnalysis.findOne({ _id: req.params.id, user: req.userId, kind: 'resume' }).select('+text');
  if (!prev || !prev.text) throw notFound('Resume not found.');
  const { data, roleTitle, roleId } = await runResumeAnalysis({ userId: req.userId, role: req.body.role, text: prev.text });
  const doc = await ResumeAnalysis.create({
    user: req.userId, kind: 'resume', role: roleTitle, roleId, fileName: prev.fileName, fileSize: prev.fileSize,
    text: prev.text, textChars: prev.textChars, score: data.score, analysis: data,
  });
  res.status(201).json({ analysis: doc.toJSON() });
});

export const analyzePortfolio = asyncHandler(async (req, res) => {
  const { role, url, details } = req.body;
  const known = findRole(role);
  const roleTitle = known ? known.title : role;
  let fetched = { ok: false, status: 'not_applicable', note: '' };
  if (url) fetched = await fetchPublicPage(url);

  // Never pretend to have analysed a site we could not read; with no details either, stop here.
  if (url && !fetched.ok && !details) {
    return res.status(422).json({
      error: { code: 'PORTFOLIO_UNREACHABLE', message: `${fetched.note || 'The portfolio could not be reached.'} Nothing was analysed. Add a short description of your projects to get feedback based on what you tell us.`, retryable: true },
      fetch: { status: fetched.status, httpStatus: fetched.httpStatus, note: fetched.note },
    });
  }
  const ctx = await buildAIContext(req.userId);
  const { system, prompt, maxTokens, temperature } = portfolioPrompt({
    role: roleTitle, roleId: known?.id, pageText: fetched.text || '', details, url, fetched: fetched.ok, profile: ctx.profile,
  });
  const { data } = await generateStructured({ feature: 'portfolio', system, prompt, schema: portfolioAnalysisSchema, maxTokens, temperature });
  const doc = await ResumeAnalysis.create({
    user: req.userId, kind: 'portfolio', role: roleTitle, roleId: known?.id, portfolioUrl: url,
    fetchStatus: { status: fetched.status, httpStatus: fetched.httpStatus, note: fetched.note },
    score: data.score, analysis: data,
  });
  await evaluateAchievements(req.userId);
  res.status(201).json({ analysis: doc.toJSON(), basedOn: fetched.ok ? (details ? 'website and your description' : 'website') : 'your description only' });
});

export const list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 10, maxLimit: 30 });
  const filter = { user: req.userId };
  if (req.query.kind) filter.kind = req.query.kind;
  const [items, total] = await Promise.all([
    ResumeAnalysis.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit).select('-analysis'),
    ResumeAnalysis.countDocuments(filter),
  ]);
  res.json({ items: items.map((i) => i.toJSON()), meta: pageMeta(pg, total) });
});

export const get = asyncHandler(async (req, res) => {
  const doc = await ResumeAnalysis.findOne({ _id: req.params.id, user: req.userId });
  if (!doc) throw notFound('Analysis not found.');
  res.json({ analysis: doc.toJSON() });
});

export const remove = asyncHandler(async (req, res) => {
  const r = await ResumeAnalysis.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Analysis not found.');
  res.json({ ok: true });
});
