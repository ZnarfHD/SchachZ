import { useEffect, useState } from 'react';

const THEME_KEY = 'schachz_theme_v1';
const LEGACY_THEME_KEY = 'schachwerk_theme_v1';
const ACCENT_KEY = 'schachz_accent_v1';

export type ThemeMode = 'light' | 'dark';
export type AccentTheme = 'emerald' | 'ocean' | 'amber' | 'violet';

export const ACCENT_THEMES: Array<{
  id: AccentTheme;
  label: string;
  swatch: string;
}> = [
  { id: 'emerald', label: 'Turnier-Grün', swatch: '#0F5132' },
  { id: 'ocean', label: 'Ozean-Blau', swatch: '#1D4ED8' },
  { id: 'amber', label: 'Bernstein', swatch: '#B45309' },
  { id: 'violet', label: 'Königs-Violett', swatch: '#6D28D9' },
];

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved =
        window.localStorage.getItem(THEME_KEY) || window.localStorage.getItem(LEGACY_THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  const [accentTheme, setAccentTheme] = useState<AccentTheme>(() => {
    try {
      const saved = window.localStorage.getItem(ACCENT_KEY);
      if (saved === 'emerald' || saved === 'ocean' || saved === 'amber' || saved === 'violet') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'emerald';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', accentTheme);
    try {
      window.localStorage.setItem(ACCENT_KEY, accentTheme);
    } catch {
      // ignore storage errors
    }
  }, [accentTheme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
    accentTheme,
    setAccentTheme,
  };
}
