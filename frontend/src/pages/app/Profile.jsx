import { useEffect, useState } from 'react';
import { Save, GraduationCap, Code2, Target, Clock } from 'lucide-react';
import { PageHeader } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ErrorState, Notice, PageSkeleton } from '../../components/ui/Feedback';
import { AboutSection, SkillsSection, GoalsSection, LearningSection, toForm, toPayload } from '../../components/profile/ProfileSections';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { fieldErrors } from '../../lib/validate';
import { get, put } from '../../lib/api';

export default function Profile() {
  useDocumentTitle('My Career Profile');
  const { user, refresh } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => get('/profile'), []);
  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [nameError, setNameError] = useState('');

  useEffect(() => { if (data) { setForm(toForm(data.profile, user?.name)); setDirty(false); } }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const [save, { loading: saving, error: saveError }] = useAction(async () => {
    if (form.fullName.trim().length < 2) { setNameError('Please enter your name'); return; }
    setNameError('');
    const out = await put('/profile', toPayload(form));
    setForm(toForm(out.profile, user?.name));
    setDirty(false);
    await refresh();
    toast.success('Profile saved');
  });

  if (loading || !form) return error ? <ErrorState error={error} onRetry={reload} /> : <PageSkeleton />;
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };
  const errors = { ...fieldErrors(saveError), ...(nameError ? { fullName: nameError } : {}) };

  return (
    <div>
      <PageHeader title="My Career Profile" description="Everything here shapes your recommendations, roadmaps and projects. The more accurate it is, the better the guidance."
        actions={<Button icon={Save} onClick={save} loading={saving} disabled={!dirty && !saving}>{dirty ? 'Save changes' : 'Saved'}</Button>} />
      <Notice className="mb-6">Skills you list here are <strong>self-reported</strong>. The Skill Gap Analyzer shows them separately from skills you have practised through tasks and interviews.</Notice>
      <div className="space-y-6">
        <Card><CardHeader icon={GraduationCap} title="About you" /><AboutSection form={form} set={set} errors={errors} /></Card>
        <Card><CardHeader icon={Code2} title="Skills and experience" /><SkillsSection form={form} set={set} /></Card>
        <Card><CardHeader icon={Target} title="Interests and goals" /><GoalsSection form={form} set={set} /></Card>
        <Card><CardHeader icon={Clock} title="Learning preferences" /><LearningSection form={form} set={set} /></Card>
      </div>
      {saveError && !Object.keys(errors).length && <ErrorState error={saveError} onRetry={save} className="mt-6" />}
      <div className="sticky bottom-4 mt-6 flex justify-end"><Button size="lg" icon={Save} onClick={save} loading={saving} disabled={!dirty && !saving} className="shadow-glow">{dirty ? 'Save changes' : 'All changes saved'}</Button></div>
    </div>
  );
}
