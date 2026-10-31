import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, GraduationCap, Code2, Target, Clock } from 'lucide-react';
import clsx from 'clsx';
import { Logo } from '../components/brand/Logo';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { AboutSection, SkillsSection, GoalsSection, LearningSection, emptyProfile, toPayload } from '../components/profile/ProfileSections';
import { post } from '../lib/api';
import { fieldErrors } from '../lib/validate';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAction } from '../hooks/useAction';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const STEPS = [
  { title: 'About you', desc: 'Your education background', icon: GraduationCap, Section: AboutSection },
  { title: 'Skills & experience', desc: 'What you already know', icon: Code2, Section: SkillsSection },
  { title: 'Interests & goals', desc: 'Where you want to go', icon: Target, Section: GoalsSection },
  { title: 'Learning style', desc: 'How and when you learn', icon: Clock, Section: LearningSection },
];

export default function Onboarding() {
  useDocumentTitle('Set up your profile');
  const { user, refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ ...emptyProfile, fullName: user?.name || '' });
  const [nameError, setNameError] = useState('');
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const [finish, { loading, error }] = useAction(async () => {
    await post('/profile/onboarding', toPayload(form));
    await refresh();
    toast.success('Profile saved. Your personalised dashboard is ready!');
    navigate('/app', { replace: true });
  });
  const [skip, { loading: skipping }] = useAction(async () => {
    await post('/profile/onboarding/skip');
    await refresh();
    navigate('/app', { replace: true });
  });

  const { Section } = STEPS[step];
  const last = step === STEPS.length - 1;
  const next = () => {
    if (step === 0 && form.fullName.trim().length < 2) return setNameError('Please enter your name');
    setNameError('');
    return last ? finish() : setStep((s) => s + 1);
  };

  return (
    <div className="min-h-screen bg-bg">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4"><Logo className="h-9 w-auto" /><ThemeToggle /></header>
      <main className="mx-auto max-w-3xl px-4 pb-16">
        <h1 className="mt-4 text-3xl font-bold text-ink">Let us personalise your journey</h1>
        <p className="mt-2 text-sm text-muted">A few questions help the AI tailor career advice, roadmaps and projects to you. Every question except your name is optional, and you can edit all of it later.</p>

        <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button type="button" onClick={() => i <= step && setStep(i)} disabled={i > step} className="w-full text-left" aria-current={i === step ? 'step' : undefined}>
                <div className={clsx('h-1.5 rounded-full transition-all', i <= step ? 'bg-brand-gradient' : 'bg-line')} />
                <div className="mt-2 hidden items-center gap-2 sm:flex">
                  <span className={clsx('grid h-6 w-6 place-items-center rounded-full text-xs font-bold', i < step ? 'bg-success text-white' : i === step ? 'bg-primary text-white' : 'bg-line text-muted')}>{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                  <span className={clsx('truncate text-xs font-medium', i === step ? 'text-ink' : 'text-muted')}>{s.title}</span>
                </div>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-muted sm:hidden">Step {step + 1} of {STEPS.length}: {STEPS[step].title}</p>

        <section className="card mt-6 p-5 sm:p-8" aria-labelledby="step-title">
          <h2 id="step-title" className="text-xl font-semibold text-ink">{STEPS[step].title}</h2>
          <p className="mb-6 mt-1 text-sm text-muted">{STEPS[step].desc}</p>
          <Section form={form} set={set} errors={{ ...fieldErrors(error), ...(nameError ? { fullName: nameError } : {}) }} />
          {error && <ErrorState error={error} className="mt-6" compact />}
        </section>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {step > 0 && <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep((s) => s - 1)} disabled={loading}>Back</Button>}
            <Button variant="ghost" onClick={skip} loading={skipping} disabled={loading}>Skip for now</Button>
          </div>
          <Button onClick={next} loading={loading} size="lg">{last ? 'Finish and open dashboard' : <>Continue<ArrowRight className="h-4 w-4" /></>}</Button>
        </div>
      </main>
    </div>
  );
}
