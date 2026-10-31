import { z } from 'zod';
import { ROLE_BY_ID } from '../../data/roles.js';

/**
 * zod schemas that validate every structured AI response.
 * They are strict about STRUCTURE (required fields, correct types) and lenient about cosmetic drift
 * (casing of enums, numbers returned as strings, over-long text which is trimmed).
 */

const str = (v) => (v === null || v === undefined ? v : String(v).trim());

export const text = (max = 800) =>
  z.preprocess(str, z.string().min(1, 'must not be empty').transform((v) => v.slice(0, max)));

export const optText = (max = 800) =>
  z.preprocess((v) => (v === null || v === undefined ? '' : String(v).trim()), z.string().transform((v) => v.slice(0, max))).default('');

export const list = (maxItems = 30, itemMax = 400) =>
  z
    .preprocess((v) => {
      if (v === null || v === undefined) return [];
      const arr = Array.isArray(v) ? v : [v];
      return arr
        .map((x) => (typeof x === 'string' ? x.trim() : x != null && typeof x !== 'object' ? String(x) : ''))
        .filter(Boolean)
        .slice(0, maxItems)
        .map((x) => x.slice(0, itemMax));
    }, z.array(z.string()))
    .default([]);

export const lenientEnum = (values, fallback) =>
  z.preprocess((v) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/[\s-]+/g, '_') : v), z.enum(values).catch(fallback));

export const num = (min, max, fallback) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? parseFloat(v) : v),
    z
      .number()
      .refine(Number.isFinite)
      .catch(fallback)
      .transform((n) => Math.min(max, Math.max(min, n)))
  );

const resourceKeys = () => list(12, 60);

const difficultyEnum = lenientEnum(['beginner', 'intermediate', 'advanced'], 'beginner');

/* ---------------------------- career recommendations ---------------------------- */

const careerRec = z.object({
  role: text(80),
  roleId: z.preprocess(
    (v) => (typeof v === 'string' && ROLE_BY_ID[v.trim().toLowerCase()] ? v.trim().toLowerCase() : null),
    z.string().nullable()
  ),
  whyItSuits: text(1500),
  fitLevel: lenientEnum(['strong', 'good', 'stretch'], 'good'),
  interestAlignment: lenientEnum(['low', 'medium', 'high'], 'medium'),
  difficulty: num(1, 5, 3).transform((n) => Math.round(n)),
  estimatedWeeks: z
    .object({ min: num(1, 260, 12), max: num(1, 260, 24) })
    .catch({ min: 12, max: 24 })
    .transform((w) => ({ min: Math.round(Math.min(w.min, w.max)), max: Math.round(Math.max(w.min, w.max)) })),
  requiredSkills: z
    .object({ technical: list(25, 80), nontechnical: list(12, 80) })
    .catch({ technical: [], nontechnical: [] }),
  languagesAndTools: list(25, 60),
  prerequisites: list(12, 200),
  learningSequence: z
    .array(
      z.object({
        stage: optText(40),
        focus: list(12, 200),
      })
    )
    .catch([]),
  recommendedProjects: z
    .array(z.object({ title: text(120), level: difficultyEnum, summary: optText(300) }))
    .catch([]),
  preparationTimeline: optText(800),
  resourceKeys: resourceKeys(),
  searchTopics: list(10, 100),
  internshipPrep: list(12, 250),
  alternativePaths: z.array(z.object({ role: text(80), reason: optText(300) })).catch([]),
  nextActions: list(8, 250),
  estimateNote: optText(300),
});

export const careerRecommendationsSchema = z.object({
  summary: optText(1200),
  recommendations: z.array(careerRec).min(1).max(6),
  disclaimer: optText(400),
});

/* --------------------------------- roadmap --------------------------------- */

const roadmapTask = z.object({
  title: text(200),
  description: optText(600),
  type: lenientEnum(['learn', 'practice', 'project', 'assessment', 'review'], 'learn'),
  topic: optText(100),
  skills: list(6, 60),
  estimatedHours: num(0.25, 40, 2),
  resourceKeys: resourceKeys(),
});

const roadmapModule = z.object({
  title: text(160),
  objective: optText(400),
  tasks: z.array(roadmapTask).min(1).max(12),
});

const roadmapWeek = z.object({
  week: num(1, 260, 1).transform((n) => Math.round(n)),
  title: optText(160),
  objective: optText(400),
  modules: z.array(roadmapModule).min(1).max(6),
});

export const roadmapSchema = z.object({
  title: text(160),
  summary: optText(1000),
  totalWeeks: num(1, 260, 12).transform((n) => Math.round(n)),
  stages: z
    .array(
      z.object({
        name: text(60),
        objective: optText(400),
        weeks: z.array(roadmapWeek).min(1).max(60),
      })
    )
    .min(1)
    .max(5),
  milestones: z
    .array(
      z.object({
        title: text(160),
        description: optText(400),
        afterWeek: num(0, 260, 0).transform((n) => Math.round(n)),
      })
    )
    .catch([]),
  adaptationNotes: optText(1000),
});

/* ------------------------------ skill gap plan ------------------------------ */

export const skillGapPlanSchema = z.object({
  summary: text(1200),
  priorities: z
    .array(
      z.object({
        skill: text(80),
        whyItMatters: optText(500),
        actions: list(8, 250),
        estimatedHours: num(1, 300, 10),
        resourceKeys: resourceKeys(),
        practiceIdea: optText(300),
      })
    )
    .min(1)
    .max(20),
  weeklyPlan: z
    .array(z.object({ week: num(1, 52, 1).transform((n) => Math.round(n)), focus: text(200), tasks: list(8, 250) }))
    .catch([]),
  projectIdeas: z
    .array(z.object({ title: text(120), skills: list(8, 60), level: difficultyEnum }))
    .catch([]),
  notes: optText(600),
});

/* -------------------------------- projects -------------------------------- */

const projectItem = z.object({
  title: text(160),
  problemStatement: text(800),
  overview: text(1200),
  difficulty: difficultyEnum,
  technologies: list(15, 60),
  skills: list(15, 60),
  features: list(12, 250),
  implementationSteps: list(14, 300),
  estimatedHours: num(1, 400, 20),
  advancedFeatures: list(8, 250),
  portfolioValue: optText(500),
  resourceKeys: resourceKeys(),
  reason: optText(500),
});

export const projectsSchema = z.object({ projects: z.array(projectItem).min(1).max(8) });

/* --------------------------------- interview --------------------------------- */

const interviewQuestion = z.object({
  type: lenientEnum(['technical', 'conceptual', 'behavioral', 'coding'], 'technical'),
  topic: text(80),
  prompt: text(1500),
  hints: list(4, 250),
  testCases: z
    .array(z.object({ input: optText(300), expectedOutput: optText(300), note: optText(200) }))
    .catch([]),
  rubric: list(8, 300),
});

export const interviewQuestionsSchema = z.object({ questions: z.array(interviewQuestion).min(1).max(15) });

export const interviewEvaluationSchema = z.object({
  score: num(0, 100, 0).transform((n) => Math.round(n)),
  verdict: lenientEnum(['strong', 'good', 'partial', 'weak'], 'partial'),
  feedback: text(2000),
  strengths: list(6, 300),
  improvements: list(6, 300),
  improvedAnswer: optText(3000),
  conceptExplanation: optText(2000),
});

/* ----------------------------------- resume ----------------------------------- */

export const resumeAnalysisSchema = z.object({
  score: num(0, 100, 50).transform((n) => Math.round(n)),
  summary: text(1200),
  extracted: z
    .object({
      skills: list(40, 60),
      education: list(8, 200),
      projects: list(12, 200),
      experience: list(12, 250),
      certifications: list(12, 150),
      keywords: list(40, 60),
    })
    .catch({ skills: [], education: [], projects: [], experience: [], certifications: [], keywords: [] }),
  strengths: list(8, 300),
  improvements: z
    .array(z.object({ area: text(80), issue: optText(400), suggestion: text(500) }))
    .max(15)
    .catch([]),
  missingSkills: list(20, 80),
  projectDescriptionTips: list(8, 400),
  highlightSuggestions: list(8, 300),
  missingSections: list(10, 100),
  clarityAndStructure: z
    .object({ score: num(0, 100, 50).transform((n) => Math.round(n)), notes: optText(600) })
    .catch({ score: 50, notes: '' }),
  roleAlignment: z
    .object({ score: num(0, 100, 50).transform((n) => Math.round(n)), notes: optText(600) })
    .catch({ score: 50, notes: '' }),
  checklist: z
    .array(z.object({ text: text(250), priority: lenientEnum(['high', 'medium', 'low'], 'medium') }))
    .max(20)
    .catch([]),
});

export const portfolioAnalysisSchema = z.object({
  score: num(0, 100, 50).transform((n) => Math.round(n)),
  summary: text(1200),
  sectionsFound: list(15, 100),
  missingSections: list(12, 100),
  projectPresentation: z
    .object({ score: num(0, 100, 50).transform((n) => Math.round(n)), notes: optText(800) })
    .catch({ score: 50, notes: '' }),
  technologyCoverage: z
    .object({ covered: list(25, 60), missing: list(15, 60) })
    .catch({ covered: [], missing: [] }),
  improvements: list(12, 350),
  skillDemonstrationIdeas: list(8, 300),
  limitations: optText(500),
});

/* ------------------------- job description / readiness ------------------------- */

export const jobAnalysisSchema = z.object({
  title: optText(120),
  company: optText(120),
  seniority: optText(60),
  summary: optText(800),
  mustHave: list(25, 80),
  niceToHave: list(20, 80),
  responsibilities: list(12, 250),
  checklist: z
    .array(
      z.object({
        text: text(250),
        category: lenientEnum(['learning', 'projects', 'resume', 'portfolio', 'interview', 'applications'], 'learning'),
      })
    )
    .max(25)
    .catch([]),
  portfolioSuggestions: list(8, 300),
  interviewTopics: list(12, 120),
});

export const internshipChecklistSchema = z.object({
  summary: optText(600),
  items: z
    .array(
      z.object({
        text: text(250),
        category: lenientEnum(['learning', 'projects', 'resume', 'portfolio', 'interview', 'applications'], 'learning'),
      })
    )
    .min(3)
    .max(25),
});

/* ------------------------------ automation outputs ------------------------------ */

export const weeklyPlanSchema = z.object({
  summary: text(600),
  days: z
    .array(
      z.object({
        day: text(20),
        sessions: z
          .array(
            z.object({
              taskId: z.preprocess((v) => (v ? String(v) : null), z.string().nullable()).catch(null),
              title: text(200),
              hours: num(0.25, 8, 1),
            })
          )
          .max(6),
      })
    )
    .min(1)
    .max(7),
  tips: list(5, 250),
});

export const progressSummarySchema = z.object({
  headline: text(200),
  achievements: list(8, 250),
  currentFocus: optText(400),
  priorities: list(6, 250),
  encouragement: optText(300),
});
