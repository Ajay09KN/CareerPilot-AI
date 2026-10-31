import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export function ThemeToggle({ className = '' }) {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button type="button" onClick={toggle} className={`grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface-2/70 text-ink transition hover:border-primary/60 ${className}`}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} aria-pressed={!dark} title={dark ? 'Light mode' : 'Dark mode'}>
      {dark ? <Sun className="h-5 w-5 text-warning" /> : <Moon className="h-5 w-5 text-primary" />}
    </button>
  );
}
