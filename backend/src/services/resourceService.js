import { Resource, Skill } from '../models/index.js';
import { RESOURCE_CATALOG, RESOURCE_KEYS } from '../data/resources.js';
import { ROLES } from '../data/roles.js';
import { ALL_CANONICAL_SKILLS, skillKey } from '../data/skillAliases.js';

const TTL_MS = 60_000;
let cache = { at: 0, map: null };

/** Idempotent: inserts new catalog entries, refreshes static fields, never overwrites verification results. */
export async function seedCatalog() {
  const ops = RESOURCE_CATALOG.map((r) => ({
    updateOne: {
      filter: { key: r.key },
      update: {
        $set: {
          title: r.title,
          url: r.url,
          type: r.type,
          difficulty: r.difficulty,
          topic: r.topic,
          technologies: r.technologies,
          roles: r.roles,
          description: r.description,
          provider: r.provider,
        },
        $setOnInsert: { key: r.key, verification: { status: 'unverified' } },
      },
      upsert: true,
    },
  }));
  await Resource.bulkWrite(ops, { ordered: false });

  const skillOps = [];
  const seen = new Set();
  for (const role of ROLES) {
    for (const s of role.skills) {
      if (seen.has(s.name)) continue;
      seen.add(s.name);
      skillOps.push({
        updateOne: {
          filter: { name: s.name },
          update: {
            $set: { category: s.category },
            $addToSet: { roles: { $each: ROLES.filter((r) => r.skills.some((x) => x.name === s.name)).map((r) => r.id) } },
            $setOnInsert: { name: s.name },
          },
          upsert: true,
        },
      });
    }
  }
  if (skillOps.length) await Skill.bulkWrite(skillOps, { ordered: false });
  cache = { at: 0, map: null };
  return { resources: RESOURCE_CATALOG.length, skills: ALL_CANONICAL_SKILLS.length };
}

async function loadMap() {
  const now = Date.now();
  if (cache.map && now - cache.at < TTL_MS) return cache.map;
  const docs = await Resource.find({}).lean();
  const map = new Map();
  for (const d of docs) map.set(d.key, d);
  cache = { at: now, map };
  return map;
}

export function invalidateResourceCache() {
  cache = { at: 0, map: null };
}

const toClient = (r) => ({
  id: String(r._id),
  key: r.key,
  title: r.title,
  url: r.url,
  type: r.type,
  difficulty: r.difficulty,
  topic: r.topic,
  technologies: r.technologies,
  description: r.description,
  provider: r.provider,
  verification: r.verification?.status || 'unverified',
});
export { toClient as resourceToClient };

/**
 * Turn AI-provided catalog keys into real resource refs. Unknown keys are dropped:
 * the model can only point at entries we actually have.
 */
export async function expandResourceKeys(keys = [], limit = 6) {
  const unique = [...new Set(keys)].filter((k) => RESOURCE_KEYS.has(k)).slice(0, limit);
  if (!unique.length) return [];
  const map = await loadMap();
  return unique.map((k) => map.get(k)).filter(Boolean).map(toClient);
}

/** Resources whose technologies include the given canonical skill (best effort, catalog-backed). */
export async function resourcesForSkill(skillName, limit = 3) {
  const target = skillKey(skillName);
  const matches = RESOURCE_CATALOG.filter((r) => r.technologies.some((t) => skillKey(t) === target));
  matches.sort((a, b) => ({ beginner: 0, intermediate: 1, advanced: 2 })[a.difficulty] - ({ beginner: 0, intermediate: 1, advanced: 2 })[b.difficulty]);
  return expandResourceKeys(matches.slice(0, limit).map((m) => m.key), limit);
}

/** Compact catalog text for prompts. Filters by role when given to keep prompts small. */
export function catalogPromptText(roleId) {
  const rows = RESOURCE_CATALOG.filter((r) => !roleId || r.roles.includes(roleId));
  const use = rows.length >= 8 ? rows : RESOURCE_CATALOG;
  return use.map((r) => `${r.key} | ${r.title} | ${r.technologies.join(', ')} | ${r.difficulty}`).join('\n');
}
