import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/layout/AuthShell';
import { Field, Input, PasswordInput } from '../components/ui/Form';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAction } from '../hooks/useAction';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { EMAIL_RE } from '../lib/validate';

export default function Login() {
  useDocumentTitle('Log in');
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submit, { loading, error, reset }] = useAction(async () => {
    const data = await login(form.email.trim(), form.password);
    toast.success(`Welcome back, ${data.user.name.split(' ')[0]}!`);
    navigate(location.state?.from && location.state.from.startsWith('/app') ? location.state.from : '/app', { replace: true });
  });

  const onSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email address';
    if (!form.password) errs.password = 'Enter your password';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    submit();
  };
  const change = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: '' })); if (error) reset(); };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to continue your learning journey." footer={<>New to CareerPilot AI? <Link to="/signup" className="font-semibold text-primary hover:underline">Create an account</Link></>}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {error && <ErrorState error={error} compact />}
        <Field label="Email" error={errors.email} required>
          {(p) => <Input {...p} type="email" autoComplete="email" value={form.email} onChange={change('email')} invalid={!!errors.email} autoFocus />}
        </Field>
        <Field label="Password" error={errors.password} required>
          {(p) => <PasswordInput {...p} autoComplete="current-password" value={form.password} onChange={change('password')} invalid={!!errors.password} />}
        </Field>
        <div className="flex justify-end"><Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">Forgot password?</Link></div>
        <Button type="submit" loading={loading} className="w-full" size="lg">{loading ? 'Logging in…' : 'Log in'}</Button>
      </form>
    </AuthShell>
  );
}
