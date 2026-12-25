export type AppTheme = 'multicolor' | 'calm_blue' | 'soft_green';

export const THEME_STORAGE_KEY = 'qist_khata_color_theme_v1';

export const DEFAULT_THEME: AppTheme = 'multicolor';

export interface ThemeMeta {
  id: AppTheme;
  metaColor: string;
  primarySwatch: string;
  bgSwatch: string;
  accentSwatches: string[];
}

export const THEME_OPTIONS: ThemeMeta[] = [
  {
    id: 'multicolor',
    metaColor: '#1F4E8C',
    primarySwatch: '#1F4E8C',
    bgSwatch: '#F4F6F9',
    accentSwatches: ['#E3EEFC', '#EEE9FB', '#DDF3F4', '#FBE9DF', '#FAE7F0'],
  },
  {
    id: 'calm_blue',
    metaColor: '#1E5AA8',
    primarySwatch: '#1E5AA8',
    bgSwatch: '#F3F6FB',
    accentSwatches: ['#E6EFFB', '#DDEAF8', '#EDF3FB', '#DCE6F5', '#E8EEF7'],
  },
  {
    id: 'soft_green',
    metaColor: '#0B6B4F',
    primarySwatch: '#0B6B4F',
    bgSwatch: '#F7F9F8',
    accentSwatches: ['#E2F4E8', '#ECFDF5', '#E6F2EE', '#EAF5F1', '#E3EFEA'],
  },
];

export function isAppTheme(value: unknown): value is AppTheme {
  return value === 'multicolor' || value === 'calm_blue' || value === 'soft_green';
}

export function loadSavedTheme(): AppTheme {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_THEME;
    }
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isAppTheme(raw) ? raw : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(theme: AppTheme): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage quota or privacy mode errors; theme still applies in memory.
  }
}

export function applyTheme(theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  const resolved = isAppTheme(theme) ? theme : DEFAULT_THEME;
  document.documentElement.dataset.theme = resolved;
  const meta = THEME_OPTIONS.find((opt) => opt.id === resolved) || THEME_OPTIONS[0];
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', meta.metaColor);
  }
}
