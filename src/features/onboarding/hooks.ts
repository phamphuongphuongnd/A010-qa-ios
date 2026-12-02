import { db, getSetting, markTablesChanged, useLive } from '@/db';
import { appDeps } from '@/services';

import { landAfterOnboarding } from './landing';
import { finishOnboarding, type FinishChoice } from './onboarding';

/**
 * Root layout gate (coordinator plug-in, app/_layout.tsx): S-01 shows until it has been finished. Turns false again
 * after S-24 "Delete all data" (settings emptied → default).
 */
export function useOnboarded(): boolean {
  'use no memo'; // fact react-compiler-use-no-memo
  return useLive(() => getSetting(db, 'onboarded'), [], ['settings']);
}

/** S-01 finish buttons: writes settings (and the sample), records where to land, refreshes the gate. */
export function finishOnboardingNow(choice: FinishChoice): void {
  const next = finishOnboarding(appDeps(), choice);
  landAfterOnboarding(next);
  markTablesChanged(['settings', 'agencies', 'jobs', 'invoices']);
}
