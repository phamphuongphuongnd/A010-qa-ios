import type { Href } from 'expo-router';

/**
 * Every link between screens goes through these builders — never a hand-written path in a screen.
 * Owner: 1A / coordinator. A Phase 2 session that needs a new route or param asks the coordinator; the folders under
 * app/ follow PLAN.md Phase 2 (table: src/navigation/screens.ts). Scheme for deep links: `terpbook://` + the same path.
 *
 * Ids are SQLite row ids. Query values are strings in the screen (`useLocalSearchParams`); parse with `parseId`.
 * An agency being created has no row yet: its editor and sections use the id `new` (draft kept in memory by S1).
 */
export type Id = number | string;

/** S-09a…S-09f: the six pages of an agency's Rate profile (product.md S-09). */
export const AGENCY_SECTIONS = ['rates', 'hours', 'surcharges', 'cancellations', 'travel', 'invoicing'] as const;
export type AgencySection = (typeof AGENCY_SECTIONS)[number];

/** S-05 opens on one of its two tabs. */
export type JobOutcome = 'cancelled' | 'no_show';

/** S-07 segmented control. */
export type JobsSegment = 'upcoming' | 'past' | 'all';

/** S-11 segmented control. */
export type InvoicesSegment = 'open' | 'sent' | 'paid' | 'all';

type Query = Record<string, string | number | boolean | undefined>;

function withQuery(path: string, query?: Query): Href {
  const parts = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return (parts.length ? `${path}?${parts.join('&')}` : path) as Href;
}

const seg = (id: Id) => encodeURIComponent(String(id));

export const routes = {
  // ── Tabs (product.md §4) ──────────────────────────────────────────────
  /** S-02 Today — tab 1, also the app's home `/`. */
  today: () => '/' as Href,
  /** S-07 Jobs — tab 2, optionally filtered to one agency / segment. */
  jobs: (opts?: { segment?: JobsSegment; agencyId?: Id }) =>
    withQuery('/jobs', { segment: opts?.segment, agencyId: opts?.agencyId }),
  /** S-11 Invoices — tab 3. */
  invoices: (opts?: { segment?: InvoicesSegment }) => withQuery('/invoices', { segment: opts?.segment }),
  /** S-16 Reports — tab 4. */
  reports: () => '/reports' as Href,
  /** S-19 More — tab 5. */
  more: () => '/more' as Href,

  // ── S1: onboarding, agencies, W-2, CEU, settings ──────────────────────
  /** S-01 Onboarding. */
  onboarding: () => '/onboarding' as Href,
  /** S-08 Agencies & employers. */
  agencies: () => '/agencies' as Href,
  /** S-09 Agency — create (`firstRun` = from S-01 "Set up my first agency": Save lands on Today). */
  agencyNew: (opts?: { firstRun?: boolean }) => withQuery('/agencies/new', { firstRun: opts?.firstRun ? 1 : undefined }),
  /** S-09 Agency — overview / edit. */
  agency: (agencyId: Id) => `/agencies/${seg(agencyId)}` as Href,
  /** S-09a…S-09f one Rate profile page (`agencyId` = `new` while creating). */
  agencySection: (agencyId: Id, section: AgencySection) => `/agencies/${seg(agencyId)}/${section}` as Href,
  /** S-10 W-2 employer — create. */
  w2New: () => '/w2/new' as Href,
  /** S-10 W-2 employer — edit. */
  w2: (w2Id: Id) => `/w2/${seg(w2Id)}` as Href,
  /** S-18 CEU log. */
  ceu: () => '/ceu' as Href,
  /** S-18a CEU entry — create. */
  ceuNew: () => '/ceu/new' as Href,
  /** S-18a CEU entry — edit. */
  ceuEntry: (entryId: Id) => `/ceu/${seg(entryId)}` as Href,
  /** S-20 Your business info (`returnTo` = the invoice that asked for it). */
  business: (opts?: { returnToInvoice?: Id }) => withQuery('/settings/business', { invoiceId: opts?.returnToInvoice }),
  /** S-22 Backup & restore. */
  backup: () => '/settings/backup' as Href,
  /** S-23 Privacy & about. */
  about: () => '/settings/about' as Href,
  /** S-24 Delete all data. */
  deleteAll: () => '/settings/delete-all' as Href,

  // ── S2: jobs ──────────────────────────────────────────────────────────
  /** S-03 Job form — create (`done` = "Already done" mode; `agencyId` preselected, e.g. from an invoice). */
  jobNew: (opts?: { agencyId?: Id; done?: boolean }) =>
    withQuery('/jobs/new', { agencyId: opts?.agencyId, done: opts?.done ? 1 : undefined }),
  /** S-03 Job form — edit. */
  jobEdit: (jobId: Id) => `/jobs/${seg(jobId)}/edit` as Href,
  /** S-03 Job form — duplicate of an existing job. */
  jobDuplicate: (jobId: Id) => withQuery('/jobs/new', { from: jobId }),
  /** S-06 Job detail. */
  job: (jobId: Id) => `/jobs/${seg(jobId)}` as Href,
  /** S-04 Complete job (sheet). */
  jobComplete: (jobId: Id) => `/jobs/${seg(jobId)}/complete` as Href,
  /** S-05 Cancelled / No-show (sheet). */
  jobOutcome: (jobId: Id, outcome: JobOutcome) => withQuery(`/jobs/${seg(jobId)}/outcome`, { outcome }),
  /** S-04a Expense (sheet) for a job — new, or one expense. */
  jobExpense: (jobId: Id, expenseId?: Id) => withQuery(`/jobs/${seg(jobId)}/expense`, { expenseId }),

  // ── S3: invoices, reports, set-aside, reminders ───────────────────────
  /** S-12 Invoice detail. */
  invoice: (invoiceId: Id) => `/invoices/${seg(invoiceId)}` as Href,
  /** S-13 Invoice PDF preview + send. */
  invoicePdf: (invoiceId: Id) => `/invoices/${seg(invoiceId)}/pdf` as Href,
  /** S-14 Record payment (sheet) — for an invoice or a portal period. */
  payment: (invoiceId: Id) => `/invoices/${seg(invoiceId)}/payment` as Href,
  /** S-15 Reconciliation period (portal agency). */
  recon: (periodId: Id) => `/recon/${seg(periodId)}` as Href,
  /** S-16a Export CSV (sheet). */
  reportsExport: () => '/reports/export' as Href,
  /** S-17 Set-aside. */
  setAside: () => '/setaside' as Href,
  /** S-21 Reminders & holidays. */
  reminders: () => '/reminders' as Href,

  // ── 1D ────────────────────────────────────────────────────────────────
  /** UI kit gallery (dev builds only). */
  gallery: () => '/dev/gallery' as Href,
} as const;

/** Route param → row id. Returns null for "new", missing or malformed values. */
export function parseId(value: string | string[] | undefined): number | null {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v || !/^\d+$/.test(v)) return null;
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Route param → Rate profile page, or null. */
export function parseSection(value: string | string[] | undefined): AgencySection | null {
  const v = Array.isArray(value) ? value[0] : value;
  return (AGENCY_SECTIONS as readonly string[]).includes(v ?? '') ? (v as AgencySection) : null;
}
