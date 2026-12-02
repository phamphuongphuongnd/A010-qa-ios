import type { Href } from 'expo-router';

import { t } from '@/i18n';
import { routes } from '@/routes';

/**
 * Every screen of product.md §5: owner session (PLAN.md Phase 2), route file(s) under app/, and a sample link
 * (ids 1 — checked by tests). Route files are thin shells: a Phase 2 session builds its screen under
 * src/features/<area>/screens/ and points its own route files at it. This table, the root layout and the tab layout
 * belong to 1A / the coordinator.
 */
export type Owner = 'S1' | 'S2' | 'S3' | '1D';

export type ScreenInfo = {
  owner: Owner;
  routes: readonly string[];
  sample: Href;
  /** Presented as a sheet (formSheet on Android, sheet on iOS). */
  sheet?: boolean;
  title: () => string;
};

export const SCREENS = {
  'S-01': { owner: 'S1', routes: ['app/onboarding/index.tsx'], sample: routes.onboarding(), title: () => t('system:s01.title') },
  'S-02': { owner: 'S2', routes: ['app/(tabs)/index.tsx'], sample: routes.today(), title: () => t('jobs:s02.title') },
  'S-03': {
    owner: 'S2',
    routes: ['app/jobs/new.tsx', 'app/jobs/[id]/edit.tsx'],
    sample: routes.jobNew(),
    title: () => t('jobs:s03.title'),
  },
  'S-04': { owner: 'S2', routes: ['app/jobs/[id]/complete.tsx'], sample: routes.jobComplete(1), sheet: true, title: () => t('jobs:s04.title') },
  'S-04a': { owner: 'S2', routes: ['app/jobs/[id]/expense.tsx'], sample: routes.jobExpense(1), sheet: true, title: () => t('jobs:s04a.title') },
  'S-05': {
    owner: 'S2',
    routes: ['app/jobs/[id]/outcome.tsx'],
    sample: routes.jobOutcome(1, 'cancelled'),
    sheet: true,
    title: () => t('jobs:s05.title'),
  },
  'S-06': { owner: 'S2', routes: ['app/jobs/[id]/index.tsx'], sample: routes.job(1), title: () => t('jobs:s06.title') },
  'S-07': { owner: 'S2', routes: ['app/(tabs)/jobs.tsx'], sample: routes.jobs(), title: () => t('jobs:s07.title') },
  'S-08': { owner: 'S1', routes: ['app/agencies/index.tsx'], sample: routes.agencies(), title: () => t('agencies:s08.title') },
  'S-09': {
    owner: 'S1',
    routes: ['app/agencies/new.tsx', 'app/agencies/[id]/index.tsx'],
    sample: routes.agency(1),
    title: () => t('agencies:s09.title'),
  },
  'S-09a': {
    owner: 'S1',
    routes: ['app/agencies/[id]/[section].tsx'],
    sample: routes.agencySection(1, 'rates'),
    title: () => t('agencies:s09a.title'),
  },
  'S-10': { owner: 'S1', routes: ['app/w2/new.tsx', 'app/w2/[id].tsx'], sample: routes.w2(1), title: () => t('agencies:s10.title') },
  'S-11': { owner: 'S3', routes: ['app/(tabs)/invoices.tsx'], sample: routes.invoices(), title: () => t('invoices:s11.title') },
  'S-12': { owner: 'S3', routes: ['app/invoices/[id]/index.tsx'], sample: routes.invoice(1), title: () => t('invoices:s12.title') },
  'S-13': { owner: 'S3', routes: ['app/invoices/[id]/pdf.tsx'], sample: routes.invoicePdf(1), title: () => t('invoices:s13.title') },
  'S-14': {
    owner: 'S3',
    routes: ['app/invoices/[id]/payment.tsx'],
    sample: routes.payment(1),
    sheet: true,
    title: () => t('invoices:s14.title'),
  },
  'S-15': { owner: 'S3', routes: ['app/recon/[id].tsx'], sample: routes.recon(1), title: () => t('invoices:s15.title') },
  'S-16': { owner: 'S3', routes: ['app/(tabs)/reports.tsx'], sample: routes.reports(), title: () => t('invoices:s16.title') },
  'S-16a': {
    owner: 'S3',
    routes: ['app/reports/export.tsx'],
    sample: routes.reportsExport(),
    sheet: true,
    title: () => t('invoices:s16a.title'),
  },
  'S-17': { owner: 'S3', routes: ['app/setaside/index.tsx'], sample: routes.setAside(), title: () => t('invoices:s17.title') },
  'S-18': { owner: 'S1', routes: ['app/ceu/index.tsx'], sample: routes.ceu(), title: () => t('system:s18.title') },
  'S-18a': { owner: 'S1', routes: ['app/ceu/new.tsx', 'app/ceu/[id].tsx'], sample: routes.ceuEntry(1), title: () => t('system:s18a.title') },
  'S-19': { owner: 'S1', routes: ['app/(tabs)/more.tsx'], sample: routes.more(), title: () => t('system:s19.title') },
  'S-20': { owner: 'S1', routes: ['app/settings/business.tsx'], sample: routes.business(), title: () => t('system:s20.title') },
  'S-21': { owner: 'S3', routes: ['app/reminders/index.tsx'], sample: routes.reminders(), title: () => t('invoices:s21.title') },
  'S-22': { owner: 'S1', routes: ['app/settings/backup.tsx'], sample: routes.backup(), title: () => t('system:s22.title') },
  'S-23': { owner: 'S1', routes: ['app/settings/about.tsx'], sample: routes.about(), title: () => t('system:s23.title') },
  'S-24': { owner: 'S1', routes: ['app/settings/delete-all.tsx'], sample: routes.deleteAll(), title: () => t('system:s24.title') },
  gallery: { owner: '1D', routes: ['app/dev/gallery.tsx'], sample: routes.gallery(), title: () => t('ui:gallery.title') },
} as const satisfies Record<string, ScreenInfo>;

export type ScreenId = keyof typeof SCREENS;

/** Root-stack route names (app/ path without `.tsx`) shown as sheets. */
export const SHEET_ROUTES: readonly string[] = Object.values(SCREENS as Record<string, ScreenInfo>)
  .filter((s) => s.sheet)
  .flatMap((s) => s.routes.map(routeName));

/**
 * Every other root-stack route behind the onboarding gate (not a tab, not a sheet, not S-01): a deep link or a
 * notification can't go round S-01.
 */
export const GATED_ROUTES: readonly string[] = Object.values(SCREENS as Record<string, ScreenInfo>)
  .filter((s) => !s.sheet)
  .flatMap((s) => s.routes)
  .filter((f) => !f.startsWith('app/(tabs)/') && f !== 'app/onboarding/index.tsx')
  .map(routeName);

/** `app/jobs/[id]/complete.tsx` → `jobs/[id]/complete`. */
export function routeName(file: string): string {
  return file.replace(/^app\//, '').replace(/\.tsx$/, '');
}
