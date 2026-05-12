'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_THEME, THEME_STORAGE_KEY, type ThemeId } from '@/lib/themes';

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * ThemeProvider — keeps the active theme in `<html data-theme="…">` and
 * mirrors it to localStorage so refreshes stay on the chosen theme.
 *
 * The pre-mount `<script>` injected by `themeInitScript()` (see below) sets
 * the attribute BEFORE React hydrates, eliminating the flash of unstyled
 * theme on first paint.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME);

  // Hydrate from localStorage / data-theme on mount.
  useEffect(() => {
    const stored = (typeof window !== 'undefined' && localStorage.getItem(THEME_STORAGE_KEY)) as
      | ThemeId
      | null;
    if (stored) {
      setThemeState(stored);
      document.documentElement.setAttribute('data-theme', stored);
    } else if (document.documentElement.dataset.theme) {
      setThemeState(document.documentElement.dataset.theme as ThemeId);
    }
  }, []);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* localStorage may be unavailable (Safari private mode etc.); ignore. */
    }
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>.');
  return ctx;
}

/**
 * Inline script that runs BEFORE hydration so the chosen theme is applied on
 * first paint (no flash). Embed via `<script dangerouslySetInnerHTML />` in
 * the root layout.
 */
export const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('${THEME_STORAGE_KEY}');
    if (!t) t = '${DEFAULT_THEME}';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', '${DEFAULT_THEME}');
  }
})();
`.trim();
