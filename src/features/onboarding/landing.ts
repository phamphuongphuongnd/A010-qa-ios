/**
 * Where to go once S-01 has finished (A008 B-40 pattern). Finishing flips `settings.onboarded`; the root stack's
 * guard then drops S-01 and shows the tabs. The tabs layout calls `useOnboardingLanding()` once mounted and pushes the
 * screen S-01 asked for (S-09 create for "Set up my first agency") above Today, so Back from it lands on Today.
 * Coordinator plug-in (TODO(merge P2)): app/(tabs)/_layout.tsx → `useOnboardingLanding()`.
 */
import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

let landing: Href | null = null;

export function landAfterOnboarding(next: Href | null): void {
  landing = next;
}

/** Takes (and clears) the pending landing. */
export function takeLanding(): Href | null {
  const next = landing;
  landing = null;
  return next;
}

export function useOnboardingLanding(): void {
  const router = useRouter();
  useEffect(() => {
    const next = takeLanding();
    if (next) router.push(next);
  }, [router]);
}
