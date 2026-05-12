/**
 * Theme catalogue — one source of truth for the three themes.
 *
 * Adding a new theme:
 *   1. Add the CSS-variable block in `app/globals.css` keyed on
 *      `[data-theme="<id>"]`.
 *   2. Add the entry below.
 *   3. The toggle in the header picks it up automatically.
 */
export type ThemeId = 'light' | 'dark' | 'creamy';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  description: string;
  /** Sample swatch shown in the toggle dropdown. */
  swatch: { bg: string; fg: string; accent: string };
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'light',
    label: 'Light',
    description: 'Clean, neutral, high contrast.',
    swatch: { bg: '#ffffff', fg: '#222', accent: '#3b6dff' },
  },
  {
    id: 'creamy',
    label: 'Creamy',
    description: 'Warm off-white with caramel accents.',
    swatch: { bg: '#fbf6e9', fg: '#3c2e1f', accent: '#b87435' },
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Slate base with indigo accents.',
    swatch: { bg: '#1b202b', fg: '#f5f6fa', accent: '#7c8df0' },
  },
];

export const DEFAULT_THEME: ThemeId = 'light';
export const THEME_STORAGE_KEY = 'tripkar.theme';
