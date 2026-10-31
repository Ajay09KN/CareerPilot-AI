import { z } from 'zod';
import { StudentProfile, User, UserPreferences } from '../models/index.js';
import { EDUCATION_LEVELS, EXPERIENCE_LEVELS, LEARNING_STYLES, SKILL_LEVELS } from '../models/StudentProfile.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { plain } from '../utils/zodCommon.js';
import { findRole, ROLES, ROLE_BY_ID } from '../data/roles.js';
import { normalizeSkill, suggestSkills } from '../data/skillAliases.js';
import { onProfileUpdated } from '../services/automation.js';
import { getPreferences } from '../services/notificationService.js';
import { badRequest } from '../utils/AppError.js';

const skillItem = z.object({
  name: plain(60, 1),
  level: z.enum(SKILL_LEVELS).default('beginner'),
});

const projectItem = z.object({
  title: plain(120, 1),
  description: plain(800).optional().default(''),
  technologies: z.array(plain(40, 1)).max(15).optional().default([]),
  url: z.string().trim().max(300).optional().default(''),
});

const experienceItem = z.object({
  type: z.enum(['internship', 'job', 'freelance', 'volunteer', 'other']).default('internship'),
  title: plain(120, 1),
  organization: plain(120).optional().default(''),
  description: plain(800).optional().default(''),
  durationMonths: z.coerce.number().min(0).max(240).optional(),
});

export const profileSchema = z
  .object({
    fullName: plain(80, 2),
    educationLevel: z.enum([...EDUCATION_LEVELS, '']),
    degree: plain(120),
    branch: plain(120),
    academicYear: plain(40),
    skills: z.array(skillItem).max(60),
    experienceLevel: z.enum(EXPERIENCE_LEVELS),
    careerInterests: z.array(plain(60, 1)).max(15),
    targetRole: plain(80),
    learningStyle: z.enum(LEARNING_STYLES),
    studyHoursPerWeek: z.coerce.number().min(1).max(80),
    preferredDurationWeeks: z.coerce.number().int().min(2).max(156).nullable(),
    completedProjects: z.array(projectItem).max(20),
    experience: z.array(experienceItem).max(15),
    careerGoals: plain(1500),
    additionalInfo: plain(1500),
  })
  .partial()
  .strict();

function normalizeProfileInput(data) {
  const out = { ...data };
  if (out.skills) {
    const seen = new Map();
    for (const s of out.skills) {
      const name = normalizeSkill(s.name);
      if (!name) continue;
      const rank = { beginner: 1, intermediate: 2, advanced: 3 };
      const prev = seen.get(name);
      if (!prev || rank[s.level] > rank[prev.level]) seen.set(name, { name, level: s.level });
    }
    out.skills = [...seen.values()];
  }
  if (out.careerInterests) out.careerInterests = [...new Set(out.careerInterests.map((s) => s.trim()))];
  if (out.targetRole !== undefined) {
    const role = findRole(out.targetRole);
    out.targetRoleId = role ? role.id : '';
    if (role) out.targetRole = role.title;
  }
  if (out.completedProjects) {
    out.completedProjects = out.completedProjects.map((p) => ({
      ...p,
      url: /^https?:\/\//i.test(p.url) ? p.url : '',
    }));
  }
  return out;
}

async function saveProfile(userId, data, { completeOnboarding = false } = {}) {
  const before = await StudentProfile.findOne({ user: userId }).lean();
  const update = normalizeProfileInput(data);
  const ops = { $set: update };
  if (data.preferredDurationWeeks === null) {
    delete update.preferredDurationWeeks;
    ops.$unset = { preferredDurationWeeks: 1 };
  }
  const profile = await StudentProfile.findOneAndUpdate({ user: userId }, { ...ops, $setOnInsert: { user: userId } }, {
    upsert: true,
    new: true,
    runValidators: true,
    setDefaultsOnInsert: true,
  });
  const userUpdate = {};
  if (update.fullName) userUpdate.name = update.fullName;
  if (completeOnboarding) userUpdate.onboardingCompleted = true;
  if (Object.keys(userUpdate).length) await User.updateOne({ _id: userId }, { $set: userUpdate });
  // Fire-and-forget automation must never break the save itself.
  await onProfileUpdated(userId, before, profile.toObject()).catch((e) => console.error('[automation] profile update:', e.message));
  return profile;
}

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await StudentProfile.findOne({ user: req.userId });
  res.json({ profile: profile ? profile.toJSON() : null, onboardingCompleted: Boolean(req.user.onboardingCompleted) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  if (!Object.keys(req.body).length) throw badRequest('Nothing to update.');
  const profile = await saveProfile(req.userId, req.body);
  res.json({ profile: profile.toJSON() });
});

export const completeOnboarding = asyncHandler(async (req, res) => {
  const profile = await saveProfile(req.userId, req.body, { completeOnboarding: true });
  res.json({ profile: profile.toJSON(), onboardingCompleted: true });
});

export const skipOnboarding = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.userId }, { $set: { onboardingCompleted: true } });
  res.json({ ok: true, onboardingCompleted: true });
});

export const suggestSkillNames = asyncHandler(async (req, res) => {
  res.json({ skills: suggestSkills(String(req.query.q || ''), 12) });
});

/* ---------------- static meta ---------------- */

export const listRoles = asyncHandler(async (_req, res) => {
  res.json({
    roles: ROLES.map((r) => ({
      id: r.id,
      title: r.title,
      icon: r.icon,
      summary: r.summary,
      difficulty: r.difficulty,
      typicalWeeks: r.typicalWeeks,
      skillCount: r.skills.length,
    })),
    enums: { educationLevels: EDUCATION_LEVELS, experienceLevels: EXPERIENCE_LEVELS, learningStyles: LEARNING_STYLES },
  });
});

export const getRole = asyncHandler(async (req, res) => {
  const role = ROLE_BY_ID[req.params.id];
  if (!role) throw badRequest('Unknown role.', 'UNKNOWN_ROLE');
  res.json({ role });
});

export { getPreferences, UserPreferences };
