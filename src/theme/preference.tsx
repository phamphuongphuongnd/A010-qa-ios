import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, type ReactNode } from 'react';

import { db, getSetting, markTablesChanged, updateSettings, useLive } from '@/db';

import { perfMark } from '@/perf/marks';

import { useSystemBarsStyle } from './systemBars';
import { ThemeProvider, useTheme, type ThemePreference } from './ThemeProvider';

/**
 * Theme preference stored in the database (settings.theme, default 'system'). Kept out of `@/theme`'s index because
 * importing `@/db` opens SQLite — Jest tests of the UI kit import `@/theme` without it. Import from '@/theme/preference'.
 */

/** Settings › Appearance value; re-renders when it changes. Call only after `ensureMigrated()`. */
export function useThemePreference(): ThemePreference {
  'use no memo'; // fact react-compiler-use-no-memo: a DB-live hook must not be memoised by the compiler.
  return useLive(() => getSetting(db, 'theme'), [], ['settings']);
}

/** Settings › Appearance: 'system' | 'light' | 'dark'. The whole app re-themes at once. */
export function setThemePreference(preference: ThemePreference): void {
  updateSettings(db, { theme: preference });
  markTablesChanged(['settings']);
}

/** App root: the stored preference → ThemeProvider, plus status bar / Android navigation bar / window colour. */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const preference = useThemePreference();
  perfMark('theme');
  return (
    <ThemeProvider preference={preference}>
      <SystemBars />
      {children}
    </ThemeProvider>
  );
}

/**
 * System bars follow the app theme, not the phone (a forced Dark on a light phone). The Android navigation bar is
 * transparent (app.json expo-navigation-bar enforceContrast: false) so the screen colour shows through; its buttons and
 * the status-bar icons switch dark / light through modules/system-bars (also on Sheet / Dialog windows). The window
 * colour stops a white flash behind screen transitions and the keyboard.
 */
export function SystemBars() {
  const { dark, colors } = useTheme();
  useSystemBarsStyle(dark);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.surface).catch(() => {});
  }, [colors.surface]);
  return <StatusBar style={dark ? 'light' : 'dark'} />;
}
