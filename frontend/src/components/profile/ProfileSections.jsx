import { Plus, Trash2 } from 'lucide-react';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { ChipSelect, SkillPicker, TagInput } from '../ui/Inputs';
import { Button } from '../ui/Button';
import { useFetch } from '../../hooks/useFetch';
import { get } from '../../lib/api';

export const EDUCATION = [
  ['high-school', 'High school'], ['diploma', 'Diploma'], ['bachelors', "Bachelor's degree"], ['masters', "Master's degree"],
  ['phd', 'PhD'], ['bootcamp', 'Bootcamp'], ['self-taught', 'Self-taught'], ['other', 'Other'],
];
const STYLES = [['visual', 'Visual'], ['reading', 'Reading'], ['hands-on', 'Hands-on'], ['video', 'Video'], ['mixed', 'Mixed']];
const EXPERIENCE = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const INTEREST_IDEAS = ['Web development', 'Artificial intelligence', 'Data analysis', 'Cloud computing', 'Cybersecurity', 'Mobile apps', 'Startups', 'Open source', 'Game development', 'Automation'];
const DURATIONS = [[8, '2 months'], [12, '3 months'], [24, '6 months'], [36, '9 months'], [52, '1 year']];

export const emptyProfile = {
  fullName: '', educationLevel: '', degree: '', branch: '', academicYear: '', skills: [], experienceLevel: 'beginner',
  careerInterests: [], targetRole: '', learningStyle: 'mixed', studyHoursPerWeek: 8, preferredDurationWeeks: '',
  completedProjects: [], experience: [], careerGoals: '', additionalInfo: '',
};

export function toForm(profile, fallbackName = '') {
  if (!profile) return { ...emptyProfile, fullName: fallbackName };
  return {
    ...emptyProfile,
    ...Object.fromEntries(Object.entries(profile).filter(([k]) => k in emptyProfile && profile[k] != null)),
    fullName: profile.fullName || fallbackName,
    preferredDurationWeeks: profile.preferredDurationWeeks || '',
    skills: (profile.skills || []).map((s) => ({ name: s.name, level: s.level })),
    completedProjects: (profile.completedProjects || []).map((p) => ({ ...p, technologies: p.technologies || [] })),
    experience: (profile.experience || []).map((e) => ({ ...e })),
  };
}

/** Converts form state to the API payload (drops blank rows, coerces numbers). */
export function toPayload(f) {
  return {
    fullName: f.fullName.trim(),
    educationLevel: f.educationLevel || '',
    degree: f.degree.trim(),
    branch: f.branch.trim(),
    academicYear: f.academicYear.trim(),
    skills: f.skills,
    experienceLevel: f.experienceLevel,
    careerInterests: f.careerInterests,
    targetRole: f.targetRole.trim(),
    learningStyle: f.learningStyle,
    studyHoursPerWeek: Number(f.studyHoursPerWeek) || 8,
    preferredDurationWeeks: f.preferredDurationWeeks ? Number(f.preferredDurationWeeks) : null,
    completedProjects: f.completedProjects.filter((p) => p.title?.trim()).map((p) => ({ title: p.title.trim(), description: (p.description || '').trim(), technologies: p.technologies || [], url: (p.url || '').trim() })),
    experience: f.experience.filter((e) => e.title?.trim()).map((e) => ({ type: e.type || 'internship', title: e.title.trim(), organization: (e.organization || '').trim(), description: (e.description || '').trim(), ...(e.durationMonths !== '' && e.durationMonths != null ? { durationMonths: Number(e.durationMonths) } : {}) })),
    careerGoals: f.careerGoals.trim(),
    additionalInfo: f.additionalInfo.trim(),
  };
}

export function AboutSection({ form, set, errors = {} }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" required error={errors.fullName} className="sm:col-span-2">
        {(p) => <Input {...p} value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} autoComplete="name" maxLength={80} />}
      </Field>
      <Field label="Education level">
        {(p) => (
          <Select {...p} value={form.educationLevel} onChange={(e) => set({ educationLevel: e.target.value })}>
            <option value="">Select…</option>
            {EDUCATION.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        )}
      </Field>
      <Field label="Degree / program" hint="e.g. B.Tech Computer Science">
        {(p) => <Input {...p} value={form.degree} onChange={(e) => set({ degree: e.target.value })} maxLength={120} />}
      </Field>
      <Field label="Branch or specialization">
        {(p) => <Input {...p} value={form.branch} onChange={(e) => set({ branch: e.target.value })} maxLength={120} />}
      </Field>
      <Field label="Current year or semester" hint="e.g. 3rd year, semester 5">
        {(p) => <Input {...p} value={form.academicYear} onChange={(e) => set({ academicYear: e.target.value })} maxLength={40} />}
      </Field>
    </div>
  );
}

export function SkillsSection({ form, set }) {
  const updateList = (key, i, patch) => set({ [key]: form[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  return (
    <div className="space-y-6">
      <Field label="Programming languages and technical skills">
        {() => <SkillPicker value={form.skills} onChange={(skills) => set({ skills })} />}
      </Field>
      <div>
        <span className="label">Overall experience level</span>
        <ChipSelect label="Experience level" options={EXPERIENCE.map(([value, label]) => ({ value, label }))} value={form.experienceLevel} onChange={(experienceLevel) => set({ experienceLevel })} />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label !mb-0">Projects you have completed</span>
          <Button variant="secondary" size="sm" icon={Plus} onClick={() => set({ completedProjects: [...form.completedProjects, { title: '', description: '', technologies: [], url: '' }] })} disabled={form.completedProjects.length >= 20}>Add project</Button>
        </div>
        {form.completedProjects.length === 0 && <p className="text-sm text-muted">Optional. Add anything you have built, even small projects.</p>}
        <div className="space-y-3">
          {form.completedProjects.map((p, i) => (
            <div key={i} className="rounded-xl border border-line bg-surface-2/40 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input aria-label="Project title" placeholder="Project title" value={p.title} maxLength={120} onChange={(e) => updateList('completedProjects', i, { title: e.target.value })} />
                <Input aria-label="Project link" placeholder="Link (optional, https://…)" value={p.url || ''} maxLength={300} onChange={(e) => updateList('completedProjects', i, { url: e.target.value })} />
                <Input aria-label="Technologies used" placeholder="Technologies, comma separated" className="sm:col-span-2" value={(p.technologies || []).join(', ')} onChange={(e) => updateList('completedProjects', i, { technologies: e.target.value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 15) })} />
                <Textarea aria-label="Project description" rows={2} placeholder="What does it do? (optional)" className="sm:col-span-2" value={p.description || ''} maxLength={800} onChange={(e) => updateList('completedProjects', i, { description: e.target.value })} />
              </div>
              <div className="mt-2 text-right"><button type="button" className="inline-flex items-center gap-1 text-xs text-muted hover:text-danger" onClick={() => set({ completedProjects: form.completedProjects.filter((_, j) => j !== i) })}><Trash2 className="h-3.5 w-3.5" />Remove</button></div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label !mb-0">Internships and work experience</span>
          <Button variant="secondary" size="sm" icon={Plus} onClick={() => set({ experience: [...form.experience, { type: 'internship', title: '', organization: '', description: '', durationMonths: '' }] })} disabled={form.experience.length >= 15}>Add experience</Button>
        </div>
        {form.experience.length === 0 && <p className="text-sm text-muted">Optional. No experience yet? That is completely fine.</p>}
        <div className="space-y-3">
          {form.experience.map((x, i) => (
            <div key={i} className="rounded-xl border border-line bg-surface-2/40 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input aria-label="Role title" placeholder="Role / title" value={x.title} maxLength={120} onChange={(e) => updateList('experience', i, { title: e.target.value })} />
                <Input aria-label="Organization" placeholder="Organization" value={x.organization || ''} maxLength={120} onChange={(e) => updateList('experience', i, { organization: e.target.value })} />
                <Select aria-label="Type" value={x.type} onChange={(e) => updateList('experience', i, { type: e.target.value })}>
                  {['internship', 'job', 'freelance', 'volunteer', 'other'].map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
                </Select>
                <Input aria-label="Duration in months" type="number" min="0" max="240" placeholder="Duration (months)" value={x.durationMonths ?? ''} onChange={(e) => updateList('experience', i, { durationMonths: e.target.value })} />
                <Textarea aria-label="What you did" rows={2} placeholder="What did you do? (optional)" className="sm:col-span-2" value={x.description || ''} maxLength={800} onChange={(e) => updateList('experience', i, { description: e.target.value })} />
              </div>
              <div className="mt-2 text-right"><button type="button" className="inline-flex items-center gap-1 text-xs text-muted hover:text-danger" onClick={() => set({ experience: form.experience.filter((_, j) => j !== i) })}><Trash2 className="h-3.5 w-3.5" />Remove</button></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GoalsSection({ form, set }) {
  const roles = useFetch(() => get('/meta/roles'), []);
  const list = roles.data?.roles || [];
  const known = list.some((r) => r.title === form.targetRole);
  return (
    <div className="space-y-5">
      <Field label="Career interests" hint="What topics excite you? Press Enter after each one.">
        {() => <TagInput value={form.careerInterests} onChange={(careerInterests) => set({ careerInterests })} suggestions={INTEREST_IDEAS} label="Career interests" />}
      </Field>
      <Field label="Target job role" hint="Not sure yet? Leave it empty and let the AI Career Advisor suggest options.">
        {(p) => (
          <>
            <Select {...p} value={known ? form.targetRole : form.targetRole ? '__other' : ''} onChange={(e) => set({ targetRole: e.target.value === '__other' ? ' ' : e.target.value })}>
              <option value="">Not decided yet</option>
              {list.map((r) => <option key={r.id} value={r.title}>{r.title}</option>)}
              <option value="__other">Other (type below)</option>
            </Select>
            {!known && form.targetRole !== '' && (
              <Input className="mt-2" aria-label="Custom target role" placeholder="Your target role" value={form.targetRole.trim() === '' ? '' : form.targetRole} maxLength={80} onChange={(e) => set({ targetRole: e.target.value })} />
            )}
          </>
        )}
      </Field>
      <Field label="Career goals" hint="Optional. For example: land a summer internship, switch to AI, build a startup.">
        {(p) => <Textarea {...p} rows={3} value={form.careerGoals} maxLength={1500} onChange={(e) => set({ careerGoals: e.target.value })} />}
      </Field>
    </div>
  );
}

export function LearningSection({ form, set }) {
  return (
    <div className="space-y-5">
      <div>
        <span className="label">Preferred learning style</span>
        <ChipSelect label="Learning style" options={STYLES.map(([value, label]) => ({ value, label }))} value={form.learningStyle} onChange={(learningStyle) => set({ learningStyle })} />
      </div>
      <Field label={`Study time available: ${form.studyHoursPerWeek} hours per week`} hint="About 1.5 hours per day is roughly 10 hours a week.">
        {(p) => <input {...p} type="range" min="1" max="40" step="1" value={form.studyHoursPerWeek} onChange={(e) => set({ studyHoursPerWeek: Number(e.target.value) })} className="w-full accent-primary" />}
      </Field>
      <div>
        <span className="label">Preferred learning duration</span>
        <ChipSelect label="Preferred duration" options={[{ value: '', label: 'No preference' }, ...DURATIONS.map(([value, label]) => ({ value, label }))]} value={form.preferredDurationWeeks} onChange={(preferredDurationWeeks) => set({ preferredDurationWeeks })} />
      </div>
      <Field label="Anything else we should know?" hint="Optional.">
        {(p) => <Textarea {...p} rows={3} value={form.additionalInfo} maxLength={1500} onChange={(e) => set({ additionalInfo: e.target.value })} />}
      </Field>
    </div>
  );
}
