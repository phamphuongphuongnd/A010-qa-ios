/**
 * Last line of defence (product requirement: no crash, no lost data). Two ways an error reaches it:
 * - thrown while rendering → expo-router's `ErrorBoundary` export of app/_layout.tsx shows <CrashScreen>;
 * - thrown in a handler, timer or listener → React Native's global handler, which in a release build closes the app.
 *   `installCrashHandler` routes those to the same screen instead (development keeps the red box).
 * Everything the user saved is already committed in SQLite (every multi-step write is one transaction), so "Reload"
 * re-mounts the screens and re-reads the database; nothing is lost. The error text is never logged: a database error
 * can quote the query's values (job data).
 */
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { t } from '@/i18n';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Txt } from './Txt';

type Listener = () => void;
let crashed = false;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());

/** Shows the crash screen (from the global handler). */
export function reportCrash(): void {
  crashed = true;
  emit();
}

export function clearCrash(): void {
  crashed = false;
  emit();
}

const subscribe = (l: Listener) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** True after an error escaped a handler (until Reload). */
export const isCrashed = () => crashed;

export function useCrashed(): boolean {
  return useSyncExternalStore(subscribe, isCrashed);
}

interface GlobalErrorUtils {
  getGlobalHandler(): (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void;
}

/**
 * Once per JS runtime. Fatal errors outside rendering show the crash screen instead of closing the app (release);
 * in development the original handler (red box) runs too. Returns the uninstaller (tests).
 */
export function installCrashHandler(
  utils: GlobalErrorUtils | undefined = (globalThis as { ErrorUtils?: GlobalErrorUtils }).ErrorUtils,
  dev = __DEV__,
): () => void {
  if (!utils) return () => {};
  const original = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    if (dev || !isFatal) original(error, isFatal);
    else {
      console.error(`Terpbook: unexpected ${error instanceof Error ? error.name : 'error'} (details not logged)`);
      reportCrash();
    }
  });
  return () => utils.setGlobalHandler(original);
}

/**
 * "Something went wrong" + Reload. Works outside every provider (theme follows the phone, like the database error);
 * the caller adds the system bars.
 */
export function CrashScreen({ onReload }: { onReload: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12, backgroundColor: colors.surface }}>
      <Txt variant="title" align="center" accessibilityRole="header">
        {t('ui:crash.title')}
      </Txt>
      <Txt variant="callout" color="inkMuted" align="center">
        {t('ui:crash.body')}
      </Txt>
      <Button label={t('ui:crash.reload')} onPress={onReload} style={{ alignSelf: 'center', marginTop: 8 }} />
    </View>
  );
}
