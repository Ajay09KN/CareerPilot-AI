import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/layout/AuthShell';
import { Field, Input, PasswordInput } from '../components/ui/Form';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAction } from '../hooks/useAction';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { EMAIL_RE, validatePassword, passwordStrength, fieldErrors } from '../lib/validate';

const STRENGTH = ['Too weak', 'Weak', 'Okay', 'Good', 'Strong'];

export default function Signup() {
  useDocumentTitle('Create your account');
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submit, { loading, error, reset }] = useAction(async () => {
    await register(form.name.trim(), form.email.trim(), form.password);
    toast.success('Account created! Let us personalise your plan.');
    navigate('/onboarding', { replace: true });
  });
  const strength = passwordStrength(form.password);
  const serverFields = fieldErrors(error);

  const onSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your name (at least 2 characters)';
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email address';
    const pw = validatePassword(form.password);
    if (pw) errs.password = pw;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    submit();
  };
  const change = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: '' })); if (error) reset(); };

  return (
    <AuthShell title="Create your account" subtitle="It takes a minute. Then we will tailor everything to you." footer={<>Already have an account? <Link to="/login" className="font-semibold text-primary hover:underline">Log in</Link></>}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {error && !Object.keys(serverFields).length && <ErrorState error={error} compact />}
        <Field label="Full name" error={errors.name || serverFields.name} required>
          {(p) => <Input {...p} autoComplete="name" value={form.name} onChange={change('name')} invalid={!!errors.name} autoFocus />}
        </Field>
        <Field label="Email" error={errors.email || (error?.code === 'EMAIL_TAKEN' ? error.message : serverFields.email)} required>
          {(p) => <Input {...p} type="email" autoComplete="email" value={form.email} onChange={change('email')} invalid={!!errors.email || error?.code === 'EMAIL_TAKEN'} />}
        </Field>
        <Field label="Password" error={errors.password || serverFields.password} required hint="At least 8 characters, with a letter and a number.">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.password} onChange={change('password')} invalid={!!errors.password} />}
        </Field>
        {form.password && (
          <div aria-live="polite">
            <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < strength ? (strength >= 3 ? 'bg-success' : strength === 2 ? 'bg-warning' : 'bg-danger') : 'bg-line'}`} />)}</div>
            <p className="mt-1 text-xs text-muted">Password strength: {STRENGTH[strength]}</p>
          </div>
        )}
        <Button type="submit" loading={loading} className="w-full" size="lg">{loading ? 'Creating account…' : 'Create account'}</Button>
        <p className="text-center text-xs text-muted">By signing up you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>
      </form>
    </AuthShell>
  );
}
