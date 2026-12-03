import agencies from './en/agencies.json';
import common from './en/common.json';
import invoices from './en/invoices.json';
import jobs from './en/jobs.json';
import system from './en/system.json';
import ui from './en/ui.json';

/**
 * One namespace per file so the parallel sessions never edit the same JSON (PLAN.md Phase 2):
 * - common   — shared words (tabs, actions, "not tax advice"). 1A / coordinator only; add keys sparingly.
 * - ui       — UI kit: status chips, a11y labels of shared components (1D)
 * - agencies — S-08…S-10: agencies, rate profile sections, rule preview, W-2 employers (S1)
 * - system   — S-01, S-18…S-20, S-22…S-24: onboarding, CEU, More, business info, backup, privacy, delete all (S1)
 * - jobs     — S-02…S-07: Today, job form, complete / cancel / no-show, expense, job detail, jobs list (S2)
 * - invoices — S-11…S-17, S-21: invoices, PDF, payments, portal reconciliation, reports + CSV, set-aside,
 *              reminders + holidays, notification texts (S3)
 * A new language = a new folder next to `en/` with the same files, added below.
 */
export const resources = {
  en: { common, ui, agencies, system, jobs, invoices },
} as const;

export const namespaces = ['common', 'ui', 'agencies', 'system', 'jobs', 'invoices'] as const;
export type Namespace = (typeof namespaces)[number];
export const defaultNS = 'common' satisfies Namespace;
