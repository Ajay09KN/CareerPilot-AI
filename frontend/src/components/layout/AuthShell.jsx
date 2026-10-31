import { Link } from 'react-router-dom';
import { Logo } from '../brand/Logo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Map, Radar, Sparkles } from 'lucide-react';

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-primary/25 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-accent/20 blur-[100px]" />
        <Logo to="/" className="relative h-11 w-auto" />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight text-ink">Turn your interests into skills, and your skills into <span className="gradient-text">opportunities</span>.</h2>
          <ul className="mt-8 space-y-4 text-sm text-muted">
            {[[Sparkles, 'Career paths matched to your profile, with the reasoning explained'], [Map, 'A learning roadmap that adapts as you progress'], [Radar, 'Skill gaps, projects and interview practice in one place']].map(([Icon, text]) => (
              <li key={text} className="flex items-start gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary"><Icon className="h-4 w-4" /></span><span className="pt-1">{text}</span></li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-muted">AI guidance is advisory. No job outcome is guaranteed.</p>
      </aside>
      <main className="flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="lg:hidden" aria-label="CareerPilot AI home"><Logo className="h-9 w-auto" /></Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-bold text-ink">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
