import { Link } from 'react-router-dom';
import { Github, Linkedin, Twitter } from 'lucide-react';
import { Logo } from '../brand/Logo';

// Replace with your own profiles at build time: VITE_SOCIAL_GITHUB, VITE_SOCIAL_LINKEDIN, VITE_SOCIAL_X
const SOCIAL = [
  { label: 'GitHub', icon: Github, url: import.meta.env.VITE_SOCIAL_GITHUB || 'https://github.com' },
  { label: 'LinkedIn', icon: Linkedin, url: import.meta.env.VITE_SOCIAL_LINKEDIN || 'https://www.linkedin.com' },
  { label: 'X (Twitter)', icon: Twitter, url: import.meta.env.VITE_SOCIAL_X || 'https://x.com' },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface/40">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo className="h-9 w-auto" />
            <p className="mt-4 max-w-xs text-sm text-muted">AI-powered career guidance and personalised learning roadmaps for students who want to start a career in technology.</p>
            <div className="mt-5 flex gap-2">
              {SOCIAL.map(({ label, icon: Icon, url }) => (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted transition hover:border-primary/60 hover:text-ink"><Icon className="h-4 w-4" /></a>
              ))}
            </div>
          </div>
          <FooterCol title="Product" links={[['Features', '/#features'], ['How It Works', '/#how-it-works'], ['Career Paths', '/#career-paths'], ['Get Started', '/signup']]} />
          <FooterCol title="Company" links={[['About', '/#about'], ['Contact', '/contact'], ['Login', '/login']]} />
          <FooterCol title="Legal" links={[['Privacy Policy', '/privacy'], ['Terms of Service', '/terms']]} />
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} CareerPilot AI. All rights reserved.</p>
          <p>AI guidance is advisory. Timelines are estimates and no job outcome is guaranteed.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-ink">{title}</h3>
      <ul className="space-y-2">
        {links.map(([label, to]) => (
          <li key={label}>{to.startsWith('/#') ? <a href={to} className="text-sm text-muted hover:text-ink">{label}</a> : <Link to={to} className="text-sm text-muted hover:text-ink">{label}</Link>}</li>
        ))}
      </ul>
    </div>
  );
}
