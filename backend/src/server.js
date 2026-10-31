import { env, assertEnv } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { seedCatalog } from './services/resourceService.js';
import { getAIStatus } from './services/ai/index.js';

async function main() {
  assertEnv();
  await connectDB();
  const seeded = await seedCatalog();
  const ai = getAIStatus();
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.info(`[server] CareerPilot AI API listening on http://localhost:${env.port} (${env.nodeEnv})`);
    console.info(`[server] catalog: ${seeded.resources} resources, ${seeded.skills} canonical skills`);
    console.info(ai.configured ? `[ai] provider=${ai.provider} model=${ai.model}` : '[ai] NOT CONFIGURED: AI features will return a clear "not configured" error until AI_API_KEY is set.');
  });

  const shutdown = async (signal) => {
    console.info(`[server] ${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[server] failed to start:', err.message);
  process.exit(1);
});
