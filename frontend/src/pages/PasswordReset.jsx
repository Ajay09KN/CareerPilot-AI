import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { AuthShell } from '../components/layout/AuthShell';
import { Field, Input, PasswordInput } from '../components/ui/Form';
import { Button } from '../components/ui/Button';
import { ErrorState, Notice } from '../components/ui/Feedback';
import { post } from '../lib/api';
import { useAction } from '../hooks/useAction';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { EMAIL_RE, validatePassword } from '../lib/validate';

export function ForgotPassword() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [submit, { loading, error }] = useAction(async () => {
    await post('/auth/forgot-password', { email: email.trim() });
    setSent(true);
  });
  const onSubmit = (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return setErr('Enter a valid email address');
    setErr('');
    return submit();
  };
  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we will send you a link to choose a new password." footer={<Link to="/login" className="font-semibold text-primary hover:underline">Back to log in</Link>}>
      {sent ? (
        <div className="card p-6 text-center">
          <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-success/15 text-success"><MailCheck className="h-6 w-6" /></span>
          <h2 className="text-lg font-semibold text-ink">Check your inbox</h2>
          <p className="mt-2 text-sm text-muted">If an account exists for <strong className="text-ink">{email}</strong>, a reset link is on its way. It is valid for 30 minutes.</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          {error && <ErrorState error={error} compact />}
          <Field label="Email" error={err} required>{(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!err} autoFocus />}</Field>
          <Button type="submit" loading={loading} className="w-full" size="lg">Send reset link</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  useDocumentTitle('Choose a new password');
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [submit, { loading, error }] = useAction(async () => {
    await post('/auth/reset-password', { token, password });
    toast.success('Password updated. Please log in.');
    navigate('/login', { replace: true });
  });
  const onSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    const pw = validatePassword(password);
    if (pw) errs.password = pw;
    if (confirm !== password) errs.confirm = 'Passwords do not match';
    setErrors(errs);
    if (!Object.keys(errs).length) submit();
  };
  return (
    <AuthShell title="Choose a new password" footer={<Link to="/login" className="font-semibold text-primary hover:underline">Back to log in</Link>}>
      {!token ? (
        <Notice tone="warn">This reset link is incomplete. Please use the link from your email, or <Link to="/forgot-password" className="font-semibold underline">request a new one</Link>.</Notice>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          {error && <ErrorState error={error} compact />}
          {error?.code === 'RESET_TOKEN_INVALID' && <Link to="/forgot-password" className="block text-sm font-semibold text-primary underline">Request a new link</Link>}
          <Field label="New password" error={errors.password} required hint="At least 8 characters, with a letter and a number.">{(p) => <PasswordInput {...p} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!errors.password} autoFocus />}</Field>
          <Field label="Confirm new password" error={errors.confirm} required>{(p) => <PasswordInput {...p} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={!!errors.confirm} />}</Field>
          <Button type="submit" loading={loading} className="w-full" size="lg">Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}
