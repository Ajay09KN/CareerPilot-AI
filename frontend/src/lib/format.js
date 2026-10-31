export const cap = (s = '') => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const titleCase = (s = '') => String(s).replace(/[_-]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

export function timeAgo(date) {
  const d = new Date(date);
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return 'just now';
  const units = [[60, 'min'], [3600, 'hour'], [86400, 'day'], [604800, 'week'], [2629800, 'month']];
  let label = 'min';
  let value = Math.max(1, Math.round(s / 60));
  for (const [secs, name] of units) {
    if (s >= secs) {
      label = name;
      value = Math.floor(s / secs);
    }
  }
  return `${value} ${label}${value === 1 ? '' : 's'} ago`;
}

export const shortDate = (date) =>
  new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export const longDate = (date) =>
  new Date(date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export const hoursLabel = (h) => (h == null ? '-' : `${Math.round(h * 10) / 10}h`);

export const pluralize = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const DIFFICULTY_STYLE = {
  beginner: 'text-success border-success/40 bg-success/10',
  intermediate: 'text-warning border-warning/40 bg-warning/10',
  advanced: 'text-danger border-danger/40 bg-danger/10',
};
