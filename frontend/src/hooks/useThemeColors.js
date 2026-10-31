import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

const read = () => {
  const s = getComputedStyle(document.documentElement);
  const c = (n) => `rgb(${s.getPropertyValue(n).trim().split(/\s+/).join(',')})`;
  return {
    primary: c('--primary'),
    accent: c('--accent'),
    text: c('--text'),
    muted: c('--muted'),
    line: c('--line'),
    surface: c('--surface'),
    success: c('--success'),
    warning: c('--warning'),
    danger: c('--danger'),
  };
};

/** Resolved theme colours as strings, for chart libraries that cannot use CSS variables. Updates on theme change. */
export function useThemeColors() {
  const { theme } = useTheme();
  const [colors, setColors] = useState(read);
  useEffect(() => {
    // wait one frame so the .dark class has been applied
    const id = requestAnimationFrame(() => setColors(read()));
    return () => cancelAnimationFrame(id);
  }, [theme]);
  return colors;
}
