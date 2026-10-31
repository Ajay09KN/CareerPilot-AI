import { StudentProfile, Project, ResumeAnalysis, Roadmap, InterviewSession } from '../models/index.js';
import { findRole } from '../data/roles.js';
import { normalizeSkill } from '../data/skillAliases.js';
import { computeGap, practicedSkillCounts, userSkillMap } from './skillGapService.js';
import { topicPerformance } from './interviewStats.js';
import { percent } from './roadmapService.js';

const LABELS = [
  [30, 'Getting started'],
  [55, 'Building foundations'],
  [75, 'Approaching internship-ready'],
  [101, 'Ready to start applying'],
];

export const READINESS_DISCLAIMER =
  'This score is an estimate calculated from the data in your account (self-reported skills, projects, resume and practice results). It is not a prediction of hiring outcomes.';

export async function computeReadiness(userId, roleInput) {
  const [profile, topics, practiced, platformDone, resume, roadmaps, portfolio, interviewAnswers] = await Promise.all([
    StudentProfile.findOne({ user: userId }).lean(),
    topicPerformance(userId),
    practicedSkillCounts(userId),
    Project.countDocuments({ user: userId, status: 'completed' }),
    ResumeAnalysis.findOne({ user: userId, kind: 'resume' }).sort({ createdAt: -1 }).select('score role createdAt').lean(),
    Roadmap.find({ user: userId, status: { $in: ['active', 'paused', 'completed'] } }).select('stats status').lean(),
    ResumeAnalysis.exists({ user: userId, kind: 'portfolio' }),
    InterviewSession.aggregate([
      { $match: { user: userId } },
      { $unwind: '$questions' },
      { $project: { n: { $size: '$questions.attempts' } } },
      { $group: { _id: null, n: { $sum: '$n' } } },
    ]),
  ]);

  const role = findRole(roleInput) || findRole(profile?.targetRoleId || profile?.targetRole);
  const gap = role ? computeGap({ profile, roleId: role.id, topics, practiced }) : null;
  const projectCount = platformDone + (profile?.completedProjects?.length || 0);
  const answers = interviewAnswers[0]?.n || 0;
  const interviewAvg = topics.length ? Math.round(topics.reduce((a, t) => a + t.avgScore * t.count, 0) / topics.reduce((a, t) => a + t.count, 0)) : 0;
  const bestRoadmap = roadmaps.reduce((m, r) => Math.max(m, percent(r.stats)), 0);

  const components = [
    { key: 'skills', label: 'Skills coverage', weight: 40, value: gap ? gap.coverage : 0, basis: 'Self-reported skills vs. entry-level baseline for the role' },
    { key: 'projects', label: 'Projects', weight: 20, value: Math.min(100, projectCount * 34), basis: `${projectCount} completed project${projectCount === 1 ? '' : 's'} (3+ = full marks)` },
    { key: 'resume', label: 'Resume', weight: 15, value: resume?.score || 0, basis: resume ? 'Latest AI resume review score' : 'No resume analysed yet' },
    { key: 'interview', label: 'Interview practice', weight: 15, value: answers ? interviewAvg : 0, basis: answers ? `${answers} practice answer${answers === 1 ? '' : 's'}, average ${interviewAvg}/100` : 'No practice answers yet' },
    { key: 'roadmap', label: 'Roadmap progress', weight: 10, value: bestRoadmap, basis: roadmaps.length ? 'Best roadmap completion' : 'No roadmap yet' },
  ];
  const score = Math.round(components.reduce((a, c) => a + (c.value * c.weight) / 100, 0));
  const label = LABELS.find(([max]) => score < max)[1];

  const criticalOpen = gap ? gap.skills.filter((s) => s.priority === 'critical' && s.status !== 'have').length : null;
  const checklist = [
    { key: 'role', text: 'Choose a target role', done: Boolean(role), link: '/app/profile' },
    { key: 'roadmap', text: 'Create a learning roadmap', done: roadmaps.length > 0, link: '/app/roadmap' },
    { key: 'skills', text: 'Close the critical skill gaps for your role', done: criticalOpen === 0, link: '/app/skills' },
    { key: 'projects', text: 'Complete at least 2 portfolio projects', done: projectCount >= 2, link: '/app/projects' },
    { key: 'resume', text: 'Get your resume reviewed', done: Boolean(resume), link: '/app/resume' },
    { key: 'portfolio', text: 'Review your portfolio', done: Boolean(portfolio), link: '/app/resume' },
    { key: 'interview', text: 'Practise at least 5 interview questions', done: answers >= 5, link: '/app/interview' },
  ];

  return {
    role: role ? { id: role.id, title: role.title } : null,
    score,
    label,
    components,
    checklist,
    gapSummary: gap ? { coverage: gap.coverage, counts: gap.counts } : null,
    disclaimer: READINESS_DISCLAIMER,
  };
}

/** Compare job-description requirements with the student's self-reported skills. Pure function. */
export function matchRequirements({ mustHave = [], niceToHave = [] }, profile) {
  const mine = userSkillMap(profile);
  const matched = [];
  const partial = [];
  const missing = [];
  let got = 0;
  let total = 0;
  const seen = new Set();
  const eval1 = (raw, weight, need) => {
    const name = normalizeSkill(raw);
    if (!name || seen.has(name)) return;
    seen.add(name);
    const have = mine.get(name) || 0;
    total += weight;
    if (have >= need) {
      matched.push(name);
      got += weight;
    } else if (have > 0) {
      partial.push(name);
      got += weight * 0.5;
    } else {
      missing.push(name);
    }
  };
  mustHave.forEach((s) => eval1(s, 2, 2));
  niceToHave.forEach((s) => eval1(s, 1, 1));
  return { percent: total ? Math.round((got / total) * 100) : 0, matched, partial, missing };
}
