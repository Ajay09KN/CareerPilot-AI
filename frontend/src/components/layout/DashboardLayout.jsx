import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { LayoutDashboard, UserCircle, Sparkles, Map, Radar, FolderKanban, BookOpen, Mic, FileText, BriefcaseBusiness, TrendingUp, Bookmark, Settings, LogOut, Menu, X } from 'lucide-react';
import { Logo } from '../brand/Logo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { NotificationBell } from './NotificationBell';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ui/Modal';

export const NAV = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/profile', label: 'My Career Profile', icon: UserCircle },
  { to: '/app/advisor', label: 'AI Career Advisor', icon: Sparkles },
  { to: '/app/roadmap', label: 'Learning Roadmap', icon: Map },
  { to: '/app/skills', label: 'Skill Gap Analyzer', icon: Radar },
  { to: '/app/projects', label: 'Project Recommendations', icon: FolderKanban },
  { to: '/app/resources', label: 'Learning Resources', icon: BookOpen },
  { to: '/app/interview', label: 'Interview Preparation', icon: Mic },
  { to: '/app/resume', label: 'Resume Analyzer', icon: FileText },
  { to: '/app/readiness', label: 'Internship Readiness', icon: BriefcaseBusiness },
  { to: '/app/progress', label: 'Progress Tracking', icon: TrendingUp },
  { to: '/app/saved', label: 'Saved Recommendations', icon: Bookmark },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

function NavList({ onNavigate, onLogout }) {
  return (
    <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 py-2">
      <ul className="space-y-1">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink to={to} end={end} onClick={onNavigate}
              className={({ isActive }) => clsx('group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition', isActive ? 'bg-primary text-white shadow-soft' : 'text-muted hover:bg-primary/10 hover:text-ink')}>
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </NavLink>
          </li>
        ))}
        <li>
          <button onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-danger/10 hover:text-danger">
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />Logout
          </button>
        </li>
      </ul>
    </nav>
  );
}

export default function DashboardLayout() {
  const [drawer, setDrawer] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    setDrawer(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (e) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [drawer]);

  const doLogout = async () => {
    await logout();
    toast.success('You have been logged out.');
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[17rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-surface/60 backdrop-blur-xl lg:flex">
        <div className="flex h-16 items-center px-5"><Logo to="/app" className="h-8 w-auto" /></div>
        <NavList onLogout={() => setConfirmLogout(true)} />
        <div className="border-t border-line p-4 text-xs text-muted">Signed in as<div className="truncate font-medium text-ink">{user?.email}</div></div>
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-fade-up flex-col border-r border-line bg-surface">
            <div className="flex h-16 items-center justify-between px-5">
              <Logo to="/app" className="h-8 w-auto" />
              <button onClick={() => setDrawer(false)} className="rounded-lg p-2 text-muted hover:text-ink" aria-label="Close menu"><X className="h-5 w-5" /></button>
            </div>
            <NavList onNavigate={() => setDrawer(false)} onLogout={() => { setDrawer(false); setConfirmLogout(true); }} />
          </aside>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setDrawer(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-line text-ink lg:hidden" aria-label="Open menu" aria-expanded={drawer}><Menu className="h-5 w-5" /></button>
            <div className="lg:hidden"><Logo variant="icon" className="h-9 w-9" to="/app" /></div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <NotificationBell />
            <button onClick={() => navigate('/app/profile')} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/70 py-1.5 pl-1.5 pr-3 transition hover:border-primary/60" aria-label="Open my profile">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-gradient text-xs font-bold text-white">{(user?.name || '?').trim().charAt(0).toUpperCase()}</span>
              <span className="hidden max-w-[8rem] truncate text-sm font-medium text-ink sm:block">{user?.name}</span>
            </button>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <ConfirmDialog open={confirmLogout} onClose={() => setConfirmLogout(false)} onConfirm={doLogout} title="Log out?" message="Your roadmaps, progress and settings are saved to your account. You can pick up where you left off any time." confirmLabel="Log out" tone="primary" />
    </div>
  );
}
