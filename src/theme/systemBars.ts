import { requireOptionalNativeModule } from 'expo';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Android status-bar icons + navigation-bar buttons follow the in-app theme (a Dark app on a light phone kept a white
 * bar: A006 B-12, A007). expo-navigation-bar's setStyle only flips the legacy flag on Android 11–14, which the system
 * ignores once the window's appearance is "controlled", so the local module `modules/system-bars` sets the platform
 * appearance on the activity window and on every <Modal> window (Sheet, Dialog). Re-applied on every theme change and
 * whenever the app comes back to the foreground. No-op on iOS and in Jest (module absent).
 */
const native = requireOptionalNativeModule<{ setBarsLight(light: boolean): Promise<void> }>('TerpbookSystemBars');

export function useSystemBarsStyle(dark: boolean) {
  useEffect(() => {
    if (Platform.OS !== 'android' || !native) return;
    const apply = () => {
      native.setBarsLight(!dark).catch((e: unknown) => console.warn('[system-bars] set failed', e));
    };
    apply();
    // Activity recreation / returning from another app can reset the window's appearance.
    const id = setTimeout(apply, 300);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') apply();
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [dark]);
}
