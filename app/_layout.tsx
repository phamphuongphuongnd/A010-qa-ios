import '@/i18n';

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ROOT_STACK_SETTINGS, RootNavigator } from '@/navigation/RootNavigator';
import { RouterBridge } from '@/services/router';

SplashScreen.preventAutoHideAsync();

// Android has Inter linked into the APK at build time (expo-font plugin in app.json) → nothing to load there.
const RUNTIME_FONTS =
  Platform.OS === 'android' ? {} : { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold };

/** Deep links (terpbook://jobs/1, a notification → /invoices/3) keep the tabs underneath for Back. */
export const unstable_settings = ROOT_STACK_SETTINGS;

/**
 * Root stack: the 5 tabs at the bottom, every other screen pushed above them (src/navigation/screens.ts).
 * Plug-in points for later sessions (merged by the coordinator, keep this file small):
 * - 1C: database migrations run before the first screen; on failure a "Terpbook couldn't open its data" screen
 *   (lesson A007/A008: check required tables in sqlite_master after migrate()).
 * - 1D: theme provider (Appearance: System / Light / Dark), status + navigation bars, snackbar host, themed nav colours.
 * - S1: onboarding gate (`onboarded` from settings), automatic backup when due + background task registration (index.ts).
 * - S3: notification channels, reminder sync, tap → route.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(RUNTIME_FONTS);
  const fontsReady = Platform.OS === 'android' || fontsLoaded || !!fontError;

  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;

  // TODO(merge P2): S1 reads `onboarded` from settings.
  const onboarded = true;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <RouterBridge />
        <RootNavigator onboarded={onboarded} />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
