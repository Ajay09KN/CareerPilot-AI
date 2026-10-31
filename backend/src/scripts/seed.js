import { assertEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedCatalog } from '../services/resourceService.js';

// Seeds the learning-resource catalog and canonical skills. Safe to run repeatedly.
// (The server also does this automatically at startup.)
assertEnv();
await connectDB();
const r = await seedCatalog();
console.info(`Seeded ${r.resources} resources and ${r.skills} skills.`);
await disconnectDB();
