const DEFAULT_TZ = 'UTC';

export function safeTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz || DEFAULT_TZ;
  } catch {
    return DEFAULT_TZ;
  }
}

/** YYYY-MM-DD for a date in the given IANA time zone. */
export function dateKey(date = new Date(), tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTimeZone(tz),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function addDays(key, days) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing the date key. */
export function weekStartKey(key) {
  const d = new Date(`${key}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return addDays(key, -dow);
}

/** Inclusive list of date keys from start to end. */
export function dateRange(startKey, endKey) {
  const out = [];
  let cur = startKey;
  let guard = 0;
  while (cur <= endKey && guard++ < 800) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

/** Current and longest streak from a collection of active date keys. */
export function computeStreaks(activeKeys, todayKey) {
  const set = new Set(activeKeys);
  if (!set.size) return { current: 0, longest: 0 };

  // current streak: count back from today (or yesterday if today has no activity yet)
  let cursor = set.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  // longest streak
  const sorted = [...set].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === addDays(sorted[i - 1], 1)) {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 1;
    }
  }
  return { current, longest: Math.max(longest, current) };
}
