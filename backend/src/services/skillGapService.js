import { ROLE_BY_ID, LEVEL_VALUE, REQUIRED_LEVEL, PRIORITY_WEIGHT } from '../data/roles.js';
import { normalizeSkill, skillKey } from '../data/skillAliases.js';
import { RoadmapTask } from '../models/index.js';

const LEVEL_LABEL = { 0: 'none', 1: 'beginner', 2: 'intermediate', 3: 'advanced' };
const PRIORITY_ORDER = { critical: 0, important: 1, nice: 2 };

export function userSkillMap(profile) {
  const map = new Map();
  for (const s of profile?.skills || []) {
    const name = normalizeSkill(s.name);
    const v = LEVEL_VALUE[s.level] || 1;
    map.set(name, Math.max(map.get(name) || 0, v));
  }
  return map;
}

/** Interview topic averages -> canonical skill scores (a topic counts for a skill if it mentions it). */
function assessedByskill(topics = [], skillNames = []) {
  const out = new Map();
  for (const name of skillNames) {
    const k = skillKey(name);
    if (k.length < 3) continue;
    const hits = topics.filter((t) => skillKey(t.topic).includes(k));
    if (!hits.length) continue;
    const count = hits.reduce((a, t) => a + t.count, 0);
    const avg = Math.round(hits.reduce((a, t) => a + t.avgScore * t.count, 0) / count);
    out.set(name, { score: avg, count });
  }
  return out;
}

export async function practicedSkillCounts(userId) {
  const rows = await RoadmapTask.aggregate([
    { $match: { user: userId, status: 'done' } },
    { $unwind: '$skills' },
    { $group: { _id: '$skills', n: { $sum: 1 } } },
  ]);
  const map = new Map();
  for (const r of rows) {
    const name = normalizeSkill(r._id);
    map.set(name, (map.get(name) || 0) + r.n);
  }
  return map;
}

/**
 * Deterministic skill-gap analysis. Self-reported levels, assessment results and platform practice are
 * kept as SEPARATE evidence fields and are never merged into a single "verified" claim.
 */
export function computeGap({ profile, roleId, topics = [], practiced = new Map() }) {
  const role = ROLE_BY_ID[roleId];
  if (!role) return null;
  const mine = userSkillMap(profile);
  const assessed = assessedByskill(topics, role.skills.map((s) => s.name));

  const skills = role.skills.map((s) => {
    const have = mine.get(s.name) || 0;
    const need = REQUIRED_LEVEL[s.priority];
    const a = assessed.get(s.name) || null;
    let status = have >= need ? 'have' : have > 0 ? 'improve' : 'missing';
    let flag = null;
    if (status === 'have' && a && a.count >= 1 && a.score < 55) {
      status = 'improve';
      flag = 'assessment_below_self_report';
    }
    // Progress 0..100 toward the required level (self-report based), softened by assessment results.
    let progress = Math.min(100, Math.round((have / need) * 100));
    if (a && a.score < 55) progress = Math.min(progress, Math.max(20, a.score));
    return {
      name: s.name,
      category: s.category,
      priority: s.priority,
      difficulty: s.difficulty,
      requiredLevel: LEVEL_LABEL[need],
      userLevel: have,
      userLevelLabel: LEVEL_LABEL[have],
      status,
      flag,
      progress,
      evidence: {
        selfReported: have ? LEVEL_LABEL[have] : null,
        assessedScore: a ? a.score : null,
        assessedAnswers: a ? a.count : 0,
        practicedTasks: practiced.get(s.name) || 0,
      },
      assessedScore: a ? a.score : null,
    };
  });

  skills.sort(
    (x, y) =>
      PRIORITY_ORDER[x.priority] - PRIORITY_ORDER[y.priority] ||
      ({ missing: 0, improve: 1, have: 2 })[x.status] - ({ missing: 0, improve: 1, have: 2 })[y.status] ||
      x.difficulty - y.difficulty
  );

  const totalWeight = skills.reduce((a, s) => a + PRIORITY_WEIGHT[s.priority], 0);
  const gotWeight = skills.reduce((a, s) => a + PRIORITY_WEIGHT[s.priority] * (s.progress / 100), 0);
  const counts = {
    total: skills.length,
    have: skills.filter((s) => s.status === 'have').length,
    improve: skills.filter((s) => s.status === 'improve').length,
    missing: skills.filter((s) => s.status === 'missing').length,
    criticalMissing: skills.filter((s) => s.priority === 'critical' && s.status !== 'have').length,
  };
  const byDifficulty = { easy: [], medium: [], hard: [] };
  for (const s of skills.filter((x) => x.status !== 'have')) {
    (s.difficulty <= 2 ? byDifficulty.easy : s.difficulty === 3 ? byDifficulty.medium : byDifficulty.hard).push(s.name);
  }
  return {
    role: { id: role.id, title: role.title },
    coverage: totalWeight ? Math.round((gotWeight / totalWeight) * 100) : 0,
    counts,
    skills,
    byDifficulty,
    note:
      'Skill levels are self-reported unless an assessed score is shown. Assessed scores come from your practice interview answers and are not formal certifications.',
  };
}

export const gapNeeds = (gap) => gap.skills.filter((s) => s.status !== 'have');
