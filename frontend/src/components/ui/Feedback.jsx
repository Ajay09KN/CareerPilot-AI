import clsx from 'clsx';
import { AlertTriangle, Inbox, RefreshCw, Sparkles, Info, Loader2 } from 'lucide-react';
import { Button } from './Button';

export const Spinner = ({ className = 'h-5 w-5' }) => <Loader2 className={clsx('animate-spin text-primary', className)} aria-label="Loading" />;

export const Skeleton = ({ className = 'h-4 w-full' }) => <div className={clsx('skeleton', className)} aria-hidden="true" />;

export function SkeletonCards({ count = 3, className = 'h-32' }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading content">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-5"><Skeleton className="mb-3 h-4 w-1/2" /><Skeleton className={className} /></div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading page">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <SkeletonCards count={3} />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={clsx('flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-10 text-center', className)}>
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-brand-gradient-soft text-primary"><Icon className="h-6 w-6" aria-hidden="true" /></span>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Error with an optional Retry button (shown when the error is retryable and onRetry is provided). */
export function ErrorState({ error, onRetry, className, compact = false }) {
  if (!error) return null;
  return (
    <div role="alert" className={clsx('rounded-2xl border border-danger/40 bg-danger/10 text-ink', compact ? 'flex items-start gap-3 p-3' : 'p-5', className)}>
      <div className={clsx('flex items-start gap-3', !compact && 'mb-0')}>
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{error.message || 'Something went wrong.'}</p>
          {error.code === 'AI_NOT_CONFIGURED' && <p className="mt-1 text-xs text-muted">This is a server setting, so retrying will not help until it is configured.</p>}
          {onRetry && error.retryable !== false && (
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry} className="mt-3">Try again</Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Notice({ tone = 'info', children, className, icon: Icon }) {
  const tones = { info: 'border-accent/40 bg-accent/10', warn: 'border-warning/40 bg-warning/10', ai: 'border-primary/40 bg-primary/10' };
  const I = Icon || (tone === 'ai' ? Sparkles : Info);
  return (
    <div className={clsx('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm text-ink', tones[tone], className)}>
      <I className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Full-screen centered loader used while the session is restored. */
export function FullPageLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-bg" role="status" aria-label="Loading">
      <Spinner className="h-8 w-8" />
    </div>
  );
}
