/**
 * S-01 Onboarding (F-01): 3 pages, "Skip" on pages 1–2 → page 3, then "Set up my first agency" (→ S-09 create,
 * Save lands on Today) or "Explore with sample data" (product.md §8 → Today). Pure parts tested in __tests__.
 */
import type { Href } from 'expo-router';

import { getSettings, updateSettings } from '@/db/repos/settings';
import { routes } from '@/routes';
import { loadSampleData } from '@/sample/load';
import type { ServiceDeps } from '@/services/ports';

export const ONBOARDING_PAGES = 3;
export type OnboardingPage = 0 | 1 | 2;
export const LAST_PAGE: OnboardingPage = 2;

export type OnboardingAction = { type: 'next' } | { type: 'back' } | { type: 'skip' } | { type: 'go'; page: OnboardingPage };

export function onboardingReducer(page: OnboardingPage, a: OnboardingAction): OnboardingPage {
  switch (a.type) {
    case 'next':
      return Math.min(LAST_PAGE, page + 1) as OnboardingPage;
    case 'back':
      return Math.max(0, page - 1) as OnboardingPage;
    case 'skip':
      return LAST_PAGE;
    case 'go':
      return a.page;
  }
}

/** "Skip" + "Next" on pages 1–2; the two finish buttons on page 3. */
export const showsSkip = (page: OnboardingPage) => page < LAST_PAGE;

/** i18n keys of a page (system:s01.pages.p1 …). */
export const PAGE_KEYS = ['p1', 'p2', 'p3'] as const;

export type FinishChoice = 'first_agency' | 'sample';

/**
 * Finishes onboarding. `sample` loads §8 (no-op when already loaded) and lands on Today; `first_agency` lands on the
 * S-09 create screen (firstRun: its Save goes to Today). Returns the screen to push above the tabs (null = Today).
 */
export function finishOnboarding(deps: ServiceDeps, choice: FinishChoice): Href | null {
  if (choice === 'sample') loadSampleData(deps);
  updateSettings(deps.db, { onboarded: true });
  return choice === 'sample' ? null : routes.agencyNew({ firstRun: true });
}

export const isOnboarded = (deps: Pick<ServiceDeps, 'db'>) => getSettings(deps.db).onboarded;
