// First, as a bare side-effect import: initialises i18n before any screen module. A named import alone is NOT enough —
// Metro `inlineRequires` (metro.config.js) defers `import { t }` until the first t() call, so a cold start on a fresh
// install rendered the onboarding with raw keys ("s01.skip", B-01). Bare imports are never inlined.
/* eslint-disable import/no-duplicates -- the bare import is deliberate (see comment above) */
import '@/i18n';
import { t } from '@/i18n';
/* eslint-enable import/no-duplicates */

import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  IBMPlexSans_700Bold,
  useFonts,
} from '@expo-google-fonts/ibm-plex-sans';
import type { ErrorBoundaryProps } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { setBackupReminderHooks } from '@/backup';
import { ensureMigrated } from '@/db';
import { useOnboarded } from '@/features/onboarding';
import { setAfterDataWipe } from '@/features/settings/actions';
import { useAppStartup } from '@/features/settings/startup';
import { ROOT_STACK_SETTINGS, RootNavigator } from '@/navigation/RootNavigator';
import { afterRestore, refreshReminders, useNotificationSetup } from '@/notifications';
import { RouterBridge } from '@/services/router';
import { afterFirstScreen, FALLBACK_MS, firstScreenSettled } from '@/services/startupGate';
import { noteTouch } from '@/services/tabPreload';
import { ThemeProvider, useTheme } from '@/theme';
import { AppThemeProvider, SystemBars } from '@/theme/preference';
import { perfMark } from '@/perf/marks';
import { Button, clearCrash, CrashScreen, installCrashHandler, SnackbarHost, Txt, useCrashed } from '@/ui';

perfMark('layoutModule');

SplashScreen.preventAutoHideAsync();

// An error thrown in a handler / timer would close the release app: show "Something went wrong" + Reload instead.
installCrashHandler();

/**
 * S3 reminders re-planned after a backup / restore (S1) and after Delete all / sample load / sample removal (S1).
 * perf3: wired after the first frame, not at module load (perf4: once the first screen settled) — '@/backup' brings the native crypto / codec / file
 * modules and the backup service with it, none of which the first frame needs. Nothing can back up or wipe before
 * then (S-22 / S-01 / S-24 are a tap away; the automatic backup starts 3 s after startup).
 */
function wireReminderHooks() {
  setBackupReminderHooks({ refresh: refreshReminders, afterRestore });
  setAfterDataWipe(() => {
    afterRestore().catch(() => {});
  });
  perfMark('wired');
}

// Android has IBM Plex Sans linked into the APK at build time (expo-font plugin in app.json) → nothing to load there.
const RUNTIME_FONTS =
  Platform.OS === 'android' ? {} : { IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold, IBMPlexSans_700Bold };

/** Deep links (terpbook://jobs/1, a notification → /invoices/3) keep the tabs underneath for Back. */
export const unstable_settings = ROOT_STACK_SETTINGS;

/**
 * Root stack: the 5 tabs at the bottom, every other screen pushed above them (src/navigation/screens.ts).
 * Plug-in points (merged by the coordinator, keep this file small):
 * - 1C: database migrations run before the first screen; on failure "Terpbook couldn't open its data" (below).
 * - 1D: AppThemeProvider (settings.theme; Settings › Appearance calls setThemePreference from '@/theme/preference'),
 *   status / navigation bars (modules/system-bars), SnackbarHost (showSnackbar from '@/ui'), themed navigator colours.
 * - S1: onboarding gate (`useOnboarded`), `useAppStartup` (holidays, backup task, automatic backup); background task
 *   defined in index.ts.
 * - S3: `useNotificationSetup` (channels, reminder sync, tap → route); reminder hooks for S1's backup / data wipe.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(RUNTIME_FONTS);
  const fontsReady = Platform.OS === 'android' || fontsLoaded || !!fontError;
  // 1C: every screen reads SQLite synchronously, so the bundled migrations finish before the first one renders.
  const [dbState, setDbState] = useState<'opening' | 'ready' | 'failed'>('opening');
  const [attempt, setAttempt] = useState(0);
  // After an error escaped a handler: the crash screen; Reload re-mounts every screen (fresh reads from SQLite).
  const crashed = useCrashed();
  const [mount, setMount] = useState(0);

  useEffect(() => {
    perfMark('migrateStart');
    ensureMigrated().then(
      () => (perfMark('migrated'), setDbState('ready')),
      () => setDbState('failed'),
    );
  }, [attempt]);

  useEffect(() => {
    if (fontsReady && dbState !== 'opening') {
      perfMark('splashHide');
      SplashScreen.hideAsync();
    }
  }, [fontsReady, dbState]);

  // S1: federal holidays, weekly backup task registration, automatic backup when due — only once migrated.
  useAppStartup(dbState === 'ready');

  // perf4: once the first screen has settled (Today: its part below the fold drawn; else FALLBACK_MS after the start).
  const ready = dbState === 'ready';
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(firstScreenSettled, FALLBACK_MS);
    const cancel = afterFirstScreen(wireReminderHooks);
    return () => {
      clearTimeout(id);
      cancel();
    };
  }, [ready]);

  if (!fontsReady || dbState === 'opening') return null;
  perfMark('rootRender');

  return (
    <GestureHandlerRootView style={{ flex: 1 }} onTouchStartCapture={noteTouch}>
      <SafeAreaProvider>
        {crashed ? (
          <ThemeProvider>
            <AppCrash
              onReload={() => {
                setMount((n) => n + 1);
                clearCrash();
              }}
            />
          </ThemeProvider>
        ) : dbState === 'failed' ? (
          // No database → no stored theme: follows the phone (useTheme reads only the provider, perf3).
          <ThemeProvider>
            <DatabaseError
              onRetry={() => {
                setDbState('opening');
                setAttempt((n) => n + 1);
              }}
            />
          </ThemeProvider>
        ) : (
          // 1D: theme from settings.theme + status / navigation bar colours (also on Sheet / Dialog windows).
          <AppThemeProvider key={mount}>
            <RootStack />
            <SnackbarHost />
          </AppThemeProvider>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** The stack, themed: `surface` behind every screen and transition, navigator colours from the tokens. */
function RootStack() {
  perfMark('rootStack');
  const { dark, colors } = useTheme();
  // S1: S-01 until finished; S-24 "Delete all data" turns it back off.
  const onboarded = useOnboarded();
  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.brand,
      background: colors.surface,
      card: colors.surfaceRaised,
      text: colors.ink,
      border: colors.line,
      notification: colors.danger,
    },
  };
  return (
    <NavThemeProvider value={navTheme}>
      {/* A006 B-23: keeps `router` from @/services/router bound to the live tree after a config change. */}
      <RouterBridge />
      <NotificationSetup />
      <RootNavigator onboarded={onboarded} contentStyle={{ backgroundColor: colors.surface }} />
    </NavThemeProvider>
  );
}

/** S3: notification channels, reminder sync, tap → route (needs the router, so inside the stack's tree). */
function NotificationSetup() {
  useNotificationSetup();
  return null;
}

/** A render error anywhere below the root (expo-router wraps the root layout in it): same screen, Reload = retry. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppCrash onReload={() => void retry()} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppCrash({ onReload }: { onReload: () => void }) {
  return (
    <>
      <SystemBars />
      <CrashScreen onReload={onReload} />
    </>
  );
}

/** The database could not be opened / migrated (disk full, corrupt file, wrong bundle): nothing else can work. */
function DatabaseError({ onRetry }: { onRetry: () => void }) {
  // No database → no stored theme: follows the phone.
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12, backgroundColor: colors.surface }}>
      <SystemBars />
      <Txt variant="title" align="center" accessibilityRole="header">
        {t('ui:dbError.title')}
      </Txt>
      <Txt variant="callout" color="inkMuted" align="center">
        {t('ui:dbError.body')}
      </Txt>
      <Button variant="secondary" label={t('ui:dbError.retry')} onPress={onRetry} style={{ alignSelf: 'center', marginTop: 8 }} />
    </View>
  );
}
