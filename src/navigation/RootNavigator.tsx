/**
 * The root stack of app/_layout.tsx: the 5 tabs at the bottom, every other screen pushed above them, sheets from
 * src/navigation/screens.ts. Kept apart from the layout (fonts, database, theme…) so navigation tests render this stack.
 *
 * Onboarding gate (lesson A008 B-40): expo-router keeps a guarded screen registered and renders a `<Redirect>` in its
 * place — `redirectTo` must point at S-01, or a fresh install opens the first unguarded route it finds.
 * S-01 is itself behind `!onboarded`, so finishing it (onboarded = true) takes it off the stack (lesson A008 B-40);
 * S1's `useOnboardingLanding` then opens the screen S-01 chose.
 */
import { Stack } from 'expo-router';
import type { ViewStyle } from 'react-native';

import { routes } from '@/routes';

import { GATED_ROUTES, SHEET_ROUTES } from './screens';

/** `anchor` (was `initialRouteName`): a deep link (`terpbook://jobs/1`) keeps the tabs underneath for Back. */
export const ROOT_STACK_SETTINGS = { anchor: '(tabs)' } as const;

export function RootNavigator({ onboarded, contentStyle }: { onboarded: boolean; contentStyle?: ViewStyle }) {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle }}>
      <Stack.Protected guard={onboarded} redirectTo={routes.onboarding()}>
        <Stack.Screen name="(tabs)" />
        {SHEET_ROUTES.map((name) => (
          <Stack.Screen
            key={name}
            name={name}
            options={{ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents' }}
          />
        ))}
        {GATED_ROUTES.map((name) => (
          <Stack.Screen key={name} name={name} />
        ))}
      </Stack.Protected>
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="onboarding/index" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}
