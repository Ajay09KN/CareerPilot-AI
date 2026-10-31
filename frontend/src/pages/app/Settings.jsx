import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, KeyRound, Moon, Palette, Sun, Target, Trash2, UserCircle } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Field, Input, PasswordInput, Select, Switch } from '../../components/ui/Form';
import { ErrorState, Notice, PageSkeleton } from '../../components/ui/Feedback';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useAction } from '../../hooks/useAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useFetch } from '../../hooks/useFetch';
import { del, get, post } from '../../lib/api';
import { fieldErrors, validatePassword } from '../../lib/validate';
import { longDate } from '../../lib/format';

const NOTIFS = [
  ['milestones', 'Milestones and achievements', 'Celebrate completed milestones and unlocked achievements.'],
  ['skillGapAlerts', 'Skill gap alerts', 'Tell me when my profile changes reveal new gaps.'],
  ['roadmapUpdates', 'Roadmap updates', 'Roadmap created, adapted or regenerated.'],
  ['aiRecommendations', 'AI recommendations', 'New career recommendations and suggestions are ready.'],
  ['weeklyPlans', 'Weekly plans', 'Weekly study plan suggestions.'],
];

const zones = () => {
  try { return Intl.supportedValuesOf('timeZone'); } catch { return ['UTC', 'Asia/Kolkata', 'America/New_York', 'Europe/London']; }
};

export default function Settings() {
  useDocumentTitle('Settings');
  const { user, preferences, updatePreferences } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [goalHours, setGoalHours] = useState(preferences?.weeklyGoalHours ?? 6);
  const [goalTasks, setGoalTasks] = useState(preferences?.weeklyGoalTasks ?? 5);
  const [saveGoals, { loading: savingGoals, error: goalsError }] = useAction(async () => {
    await updatePreferences({ weeklyGoalHours: Number(goalHours), weeklyGoalTasks: Number(goalTasks) });
    toast.success('Weekly goals updated');
  });
  const quick = async (patch, msg) => { try { await updatePreferences(patch); if (msg) toast.success(msg); } catch (e) { toast.error('Could not save that setting. Please try again.'); } };

  if (!preferences) return <PageSkeleton />;
  const tzList = zones();

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" description="Manage your account, appearance, goals and notifications." />
      <div className="space-y-6">
        <Card>
          <CardHeader icon={UserCircle} title="Account" />
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted">Name</dt><dd className="font-medium text-ink">{user.name}</dd></div>
            <div><dt className="text-xs text-muted">Email</dt><dd className="font-medium text-ink">{user.email}</dd></div>
            {user.createdAt && <div><dt className="text-xs text-muted">Member since</dt><dd className="font-medium text-ink">{longDate(user.createdAt)}</dd></div>}
          </dl>
          <p className="mt-3 text-xs text-muted">Edit your education, skills and goals in <a className="text-primary hover:underline" href="/app/profile">My Career Profile</a>.</p>
        </Card>

        <Card>
          <CardHeader icon={Palette} title="Appearance" subtitle="Your choice is saved to this device and your account." />
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Theme">
            {[['dark', 'Dark', Moon], ['light', 'Light', Sun]].map(([v, label, Icon]) => (
              <button key={v} role="radio" aria-checked={theme === v} onClick={() => setTheme(v)} className={clsx('flex items-center gap-3 rounded-xl border p-4 text-left transition', theme === v ? 'border-primary bg-primary/10' : 'border-line hover:border-primary/50')}>
                <Icon className="h-5 w-5 text-primary" /><span className="font-medium text-ink">{label}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader icon={Target} title="Study goals" subtitle="Used for the weekly progress bars on your dashboard." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Hours per week">{(p) => <Input {...p} type="number" min="1" max="80" value={goalHours} onChange={(e) => setGoalHours(e.target.value)} />}</Field>
            <Field label="Tasks per week">{(p) => <Input {...p} type="number" min="1" max="50" value={goalTasks} onChange={(e) => setGoalTasks(e.target.value)} />}</Field>
            <Field label="Preferred study time">{(p) => <Select {...p} value={preferences.preferredStudyTime} onChange={(e) => quick({ preferredStudyTime: e.target.value }, 'Saved')}>{['flexible', 'morning', 'afternoon', 'evening', 'night'].map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}</Select>}</Field>
            <Field label="Time zone" hint="Used for streaks and weekly goals.">{(p) => <Select {...p} value={preferences.timezone} onChange={(e) => quick({ timezone: e.target.value }, 'Time zone saved')}>{[...new Set([preferences.timezone, ...tzList])].map((z) => <option key={z}>{z}</option>)}</Select>}</Field>
          </div>
          {goalsError && <ErrorState error={goalsError} compact className="mt-3" />}
          <Button className="mt-4" onClick={saveGoals} loading={savingGoals}>Save goals</Button>
        </Card>

        <Card>
          <CardHeader icon={Bell} title="Notifications and automation" />
          <div className="space-y-4">
            <Switch checked={preferences.automationEnabled} onChange={(v) => quick({ automationEnabled: v })} label="Smart suggestions" description="Let CareerPilot suggest extra practice and roadmap changes based on your activity. Anything you request yourself still works when this is off." />
            <hr className="border-line" />
            {NOTIFS.map(([k, label, desc]) => <Switch key={k} checked={preferences.notifications[k]} onChange={(v) => quick({ notifications: { [k]: v } })} label={label} description={desc} />)}
          </div>
        </Card>

        <PasswordCard />
        <DangerCard />
      </div>
    </div>
  );
}

function PasswordCard() {
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [run, { loading, error }] = useAction(async () => {
    await post('/auth/change-password', { currentPassword: f.currentPassword, newPassword: f.newPassword });
    setF({ currentPassword: '', newPassword: '', confirm: '' });
    toast.success('Password changed');
  });
  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!f.currentPassword) errs.currentPassword = 'Enter your current password';
    const pw = validatePassword(f.newPassword);
    if (pw) errs.newPassword = pw;
    if (f.confirm !== f.newPassword) errs.confirm = 'Passwords do not match';
    setErrors(errs);
    if (!Object.keys(errs).length) run();
  };
  const srv = fieldErrors(error);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  return (
    <Card>
      <CardHeader icon={KeyRound} title="Change password" />
      <form onSubmit={submit} noValidate className="grid gap-4 sm:max-w-md">
        <Field label="Current password" error={errors.currentPassword || (error?.code === 'INVALID_CREDENTIALS' ? error.message : srv.currentPassword)}>{(p) => <PasswordInput {...p} autoComplete="current-password" value={f.currentPassword} onChange={set('currentPassword')} />}</Field>
        <Field label="New password" error={errors.newPassword || srv.newPassword}>{(p) => <PasswordInput {...p} autoComplete="new-password" value={f.newPassword} onChange={set('newPassword')} />}</Field>
        <Field label="Confirm new password" error={errors.confirm}>{(p) => <PasswordInput {...p} autoComplete="new-password" value={f.confirm} onChange={set('confirm')} />}</Field>
        {error && !Object.keys(srv).length && error.code !== 'INVALID_CREDENTIALS' && <ErrorState error={error} compact />}
        <div><Button type="submit" loading={loading}>Update password</Button></div>
      </form>
    </Card>
  );
}

function DangerCard() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [run, { loading, error }] = useAction(async () => {
    await del('/auth/account', { password, confirm });
    setOpen(false);
    setUser(null);
    toast.success('Your account and data were deleted.');
    navigate('/', { replace: true });
  });
  return (
    <Card className="border-danger/40">
      <CardHeader icon={Trash2} title="Delete account" subtitle="Permanently removes your profile, roadmaps, analyses, conversations and progress. This cannot be undone." />
      <Button variant="danger" onClick={() => setOpen(true)}>Delete my account</Button>
      <Modal open={open} onClose={loading ? undefined : () => setOpen(false)} title="Delete your account?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)} disabled={loading}>Cancel</Button><Button variant="danger" loading={loading} disabled={confirm !== 'DELETE' || !password} onClick={run}>Delete forever</Button></>}>
        <Notice tone="warn" className="mb-4">All of your data will be permanently deleted.</Notice>
        <div className="space-y-4">
          <Field label="Your password">{(p) => <PasswordInput {...p} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} data-autofocus />}</Field>
          <Field label="Type DELETE to confirm">{(p) => <Input {...p} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />}</Field>
          {error && <ErrorState error={error} compact />}
        </div>
      </Modal>
    </Card>
  );
}
