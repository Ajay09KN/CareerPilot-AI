import { assertEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { Resource } from '../models/index.js';
import { seedCatalog } from '../services/resourceService.js';

/**
 * Checks every catalog URL with a HEAD (falling back to GET) request and records the result.
 * Needs outbound internet access. A resource is only ever shown as "verified" after passing this check.
 *   npm run verify:resources
 */
assertEnv();
await connectDB();
await seedCatalog();
const resources = await Resource.find({});
let ok = 0;
let broken = 0;
const queue = [...resources];
const worker = async () => {
  while (queue.length) {
    const r = queue.shift();
    let status = 0;
    try {
      let res = await fetch(r.url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'CareerPilotLinkCheck/1.0' } });
      if (res.status === 405 || res.status === 403 || res.status === 400) {
        res = await fetch(r.url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'CareerPilotLinkCheck/1.0' } });
      }
      status = res.status;
    } catch {
      status = 0;
    }
    const good = status >= 200 && status < 400;
    // Some sites block bots (403/429); those stay "unverified" instead of being marked broken.
    const state = good ? 'ok' : [401, 403, 429].includes(status) ? 'unverified' : 'broken';
    await Resource.updateOne({ _id: r._id }, { $set: { verification: { status: state, checkedAt: new Date(), httpStatus: status } } });
    if (state === 'ok') ok += 1;
    if (state === 'broken') {
      broken += 1;
      console.warn(`BROKEN (${status}): ${r.title} -> ${r.url}`);
    }
  }
};
await Promise.all(Array.from({ length: 6 }, worker));
console.info(`Checked ${resources.length} links: ${ok} ok, ${broken} broken, ${resources.length - ok - broken} could not be verified.`);
await disconnectDB();
