import { describe, expect, it } from 'vitest';
import { EMAIL_RE, fieldErrors, passwordStrength, validatePassword } from './validate';
import { cap, hoursLabel, pluralize, timeAgo, titleCase } from './format';
import { parseError } from './api';
import { emptyProfile, toForm, toPayload } from '../components/profile/ProfileSections';

describe('validate', () => {
  it('accepts and rejects emails', () => {
    expect(EMAIL_RE.test('a@b.co')).toBe(true);
    expect(EMAIL_RE.test('nope')).toBe(false);
    expect(EMAIL_RE.test('a b@c.com')).toBe(false);
  });
  it('enforces the password rule (8+ chars, a letter and a number)', () => {
    expect(validatePassword('')).toMatch(/required/i);
    expect(validatePassword('short1')).toMatch(/8/);
    expect(validatePassword('allletters')).toMatch(/letter and one number/);
    expect(validatePassword('12345678')).toMatch(/letter and one number/);
    expect(validatePassword('Passw0rdOK')).toBe('');
  });
  it('scores password strength 0-4', () => {
    expect(passwordStrength('a')).toBe(0);
    expect(passwordStrength('Passw0rd!long')).toBe(4);
  });
  it('maps API details to field errors', () => {
    expect(fieldErrors({ details: [{ field: 'email', message: 'bad' }, { field: 'email', message: 'dup' }] })).toEqual({ email: 'bad' });
    expect(fieldErrors(null)).toEqual({});
  });
});

describe('format', () => {
  it('formats text helpers', () => {
    expect(cap('hello')).toBe('Hello');
    expect(titleCase('in_progress')).toBe('In Progress');
    expect(titleCase('data-analyst')).toBe('Data Analyst');
  });
  it('formats relative times', () => {
    expect(timeAgo(new Date())).toBe('just now');
    expect(timeAgo(new Date(Date.now() - 3 * 3600 * 1000))).toBe('3 hours ago');
    expect(timeAgo(new Date(Date.now() - 86400 * 1000))).toBe('1 day ago');
  });
  it('exports pluralize and hoursLabel', () => {
    expect(typeof pluralize).toBe('function');
    expect(typeof hoursLabel).toBe('function');
  });
});

describe('parseError', () => {
  it('reads the API error envelope', () => {
    const e = parseError({ response: { status: 409, data: { error: { message: 'Taken', code: 'EMAIL_TAKEN' } } } });
    expect(e).toMatchObject({ message: 'Taken', code: 'EMAIL_TAKEN', status: 409, retryable: false });
  });
  it('marks server errors and AI retryable flags', () => {
    expect(parseError({ response: { status: 502, data: { error: { message: 'x', code: 'AI_UNAVAILABLE', retryable: true } } } }).retryable).toBe(true);
    expect(parseError({ response: { status: 500, data: { error: { message: 'x' } } } }).retryable).toBe(true);
  });
  it('explains network failures and timeouts', () => {
    expect(parseError({ message: 'Network Error', request: {} }).code).toBe('NETWORK');
    expect(parseError({ code: 'ECONNABORTED' }).code).toBe('TIMEOUT');
  });
});

describe('profile form mapping', () => {
  it('builds an empty form with the fallback name', () => {
    expect(toForm(null, 'Asha').fullName).toBe('Asha');
  });
  it('drops blank project/experience rows and coerces numbers', () => {
    const payload = toPayload({
      ...emptyProfile,
      fullName: ' Asha ',
      studyHoursPerWeek: '12',
      preferredDurationWeeks: '',
      completedProjects: [{ title: ' ', description: '', technologies: [], url: '' }, { title: 'Blog', description: 'x', technologies: ['React'], url: '' }],
      experience: [{ type: 'internship', title: '', organization: '', description: '', durationMonths: '' }, { type: 'job', title: 'Dev', organization: 'Acme', description: '', durationMonths: '6' }],
    });
    expect(payload.fullName).toBe('Asha');
    expect(payload.studyHoursPerWeek).toBe(12);
    expect(payload.preferredDurationWeeks).toBeNull();
    expect(payload.completedProjects).toHaveLength(1);
    expect(payload.experience).toEqual([{ type: 'job', title: 'Dev', organization: 'Acme', description: '', durationMonths: 6 }]);
  });
  it('round-trips an API profile', () => {
    const f = toForm({ fullName: 'A', skills: [{ name: 'Python', level: 'beginner', extra: 1 }], studyHoursPerWeek: 5, preferredDurationWeeks: 12 });
    expect(f.skills).toEqual([{ name: 'Python', level: 'beginner' }]);
    expect(f.preferredDurationWeeks).toBe(12);
  });
});
