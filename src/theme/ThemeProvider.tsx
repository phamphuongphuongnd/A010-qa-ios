import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import { palettes, radius, shadows, size, space, type, type Palette, type Scheme, type Shadows } from './tokens';

/** Settings › Appearance (S-19/S-21). 'system' follows the phone. Stored in settings.theme (src/db/repos/settings.ts). */
export type ThemePreference = 'system' | 'light' | 'dark';

export interface Theme {
  scheme: Scheme;
  dark: boolean;
  colors: Palette;
  shadows: Shadows;
  type: typeof type;
  space: typeof space;
  radius: typeof radius;
  size: typeof size;
}

export function themeFor(scheme: Scheme): Theme {
  return { scheme, dark: scheme === 'dark', colors: palettes[scheme], shadows: shadows[scheme], type, space, radius, size };
}

export const THEMES: Record<Scheme, Theme> = { light: themeFor('light'), dark: themeFor('dark') };

export function resolveScheme(preference: ThemePreference, system: string | null | undefined): Scheme {
  if (preference === 'light' || preference === 'dark') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

const ThemeCtx = createContext<Theme | null>(null);

/**
 * Light / dark from the phone, or forced by `preference`. The app root uses `AppThemeProvider` (preference from the
 * database, '@/theme/preference'); nest one with `preference="dark"` to force a subtree (the gallery does).
 */
export function ThemeProvider({ preference = 'system', children }: { preference?: ThemePreference; children: ReactNode }) {
  const system = useColorScheme();
  const scheme = resolveScheme(preference, system);
  const value = useMemo(() => THEMES[scheme], [scheme]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

/**
 * Current theme. perf3: only the context — no `useColorScheme()` per component (every Txt / Button / chip subscribed
 * to Appearance on its own; one screen has hundreds). Every app tree sits under a ThemeProvider (app/_layout.tsx wraps
 * the crash and database-error screens too); outside one (unit tests) it is the phone's scheme at render time.
 */
export function useTheme(): Theme {
  return useContext(ThemeCtx) ?? THEMES[Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** '#1d5c4c' + 0.12 → 'rgba(29,92,76,0.12)'. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
