/**
 * SQLite schema (product.md §7). Money: INTEGER cents (`…_cents`). Durations: INTEGER minutes. Miles: INTEGER tenths.
 * Job times: `LocalDateTime` text 'YYYY-MM-DDTHH:mm' (wall clock, no zone — src/domain/types.ts). Dates 'YYYY-MM-DD'.
 * Row timestamps (`created_at`, `closed_at`…): ISO 8601 UTC. JSON columns hold the shared domain types.
 * No consumer names, no health details anywhere — never add such a column.
 * Change → `npx drizzle-kit generate` (new SQL in drizzle/, bundled by drizzle/migrations.js, run at app start).
 * Never regenerate a migration already installed on a test phone: add the next one (fact metro-cache-shared-migrations).
 */
import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type {
  AssignmentType,
  ExpenseKind,
  JobBilling,
  LineGroup,
  LineTag,
  LocalDate,
  LocalDateTime,
  RateProfile,
  SurchargeKind,
} from '@/domain/types';

const now = sql`(strftime('%Y-%m-%dT%H:%M:%SZ','now'))`;
const id = () => integer('id').primaryKey({ autoIncrement: true });
const bool = (name: string) => integer(name, { mode: 'boolean' });
const json = <T>(name: string) => text(name, { mode: 'json' }).$type<T>();
const isSample = () => bool('is_sample').notNull().default(false);

// ---------------- Agencies + rules ----------------

export const agencies = sqliteTable('agencies', {
  id: id(),
  name: text('name').notNull(),
  /** One of the 8 palette keys (S-09). */
  color: text('color').notNull(),
  billingEmail: text('billing_email'),
  billingAddress: text('billing_address'),
  contactName: text('contact_name'),
  contactPhone: text('contact_phone'),
  /** Portal agency: Reconciliation periods instead of PDF invoices (S-09f). */
  isPortal: bool('is_portal').notNull().default(false),
  archivedAt: text('archived_at'),
  createdAt: text('created_at').notNull().default(now),
  isSample: isSample(),
});

/** One current Rate profile per agency; `rules` is validated by `rateProfileSchema` (./rules.ts) on every write. */
export const rateProfiles = sqliteTable(
  'rate_profiles',
  {
    id: id(),
    agencyId: integer('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    rules: json<RateProfile>('rules').notNull(),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (t) => [uniqueIndex('rate_profiles_agency').on(t.agencyId)],
);

export const w2Sources = sqliteTable('w2_sources', {
  id: id(),
  name: text('name').notNull(),
  color: text('color').notNull(),
  wageCents: integer('wage_cents').notNull(),
  note: text('note'),
  archivedAt: text('archived_at'),
  createdAt: text('created_at').notNull().default(now),
  isSample: isSample(),
});

// ---------------- Jobs ----------------

/** Stored status. "Needs closing" / "Today" are derived from `upcoming` + the clock. */
export type JobStatus = 'upcoming' | 'completed' | 'cancelled' | 'no_show';

export const jobs = sqliteTable(
  'jobs',
  {
    id: id(),
    /** Exactly one of agency_id / w2_id is set. */
    agencyId: integer('agency_id').references(() => agencies.id),
    w2Id: integer('w2_id').references(() => w2Sources.id),
    /** "Agency job #" (optional). */
    jobNo: text('job_no'),
    type: text('type').$type<AssignmentType>().notNull(),
    bookedStart: text('booked_start').$type<LocalDateTime>().notNull(),
    /** May be earlier than booked_start → ends the next day (§3.1). */
    bookedEnd: text('booked_end').$type<LocalDateTime>().notNull(),
    offeredAt: text('offered_at').$type<LocalDateTime>(),
    location: text('location'),
    note: text('note'),
    team: bool('team').notNull().default(false),
    status: text('status').$type<JobStatus>().notNull().default('upcoming'),
    actualStart: text('actual_start').$type<LocalDateTime>(),
    actualEnd: text('actual_end').$type<LocalDateTime>(),
    cancelNoticeAt: text('cancel_notice_at').$type<LocalDateTime>(),
    milesTenths: integer('miles_tenths').notNull().default(0),
    travelMin: integer('travel_min').notNull().default(0),
    surchargeOverrides: json<Partial<Record<SurchargeKind, 'on' | 'off'>>>('surcharge_overrides').notNull().default({}),
    /** Negotiated hourly for this job only (replaces the type / team / base rate); null = the agency's rates. */
    rateOverrideCents: integer('rate_override_cents'),
    /** Negotiated flat fee for the service (performance jobs); null = bill by the hour. */
    flatFeeCents: integer('flat_fee_cents'),
    /** Unpaid break taken off the Actual time before rounding. */
    unpaidBreakMin: integer('unpaid_break_min').notNull().default(0),
    /** When the user marked "told the agency the job ran long" (ISO local date-time); null = not told. */
    overrunToldAt: text('overrun_told_at').$type<LocalDateTime>(),
    /** Agency-portal agencies: the date the user entered / closed this job in the agency's own portal. */
    portalEnteredOn: text('portal_entered_on').$type<LocalDate>(),
    /** Copy of the agency's Rate profile taken when the job was closed (null while upcoming and for W-2 jobs). */
    ruleSnapshot: json<RateProfile>('rule_snapshot'),
    /** Engine result stored on close (null while upcoming and for W-2 jobs) — `lines` of product.md §7. */
    billing: json<JobBilling>('billing'),
    /** W-2: wage snapshot taken on close. */
    wageCents: integer('wage_cents'),
    /** Closed: billing total (Agency) or worked minutes × wage (W-2). 0 while upcoming. */
    totalCents: integer('total_cents').notNull().default(0),
    invoiceId: integer('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
    closedAt: text('closed_at'),
    createdAt: text('created_at').notNull().default(now),
    updatedAt: text('updated_at').notNull().default(now),
    isSample: isSample(),
  },
  (t) => [
    index('jobs_booked_start').on(t.bookedStart),
    index('jobs_agency').on(t.agencyId),
    index('jobs_w2').on(t.w2Id),
    index('jobs_invoice').on(t.invoiceId),
  ],
);

export const expenses = sqliteTable(
  'expenses',
  {
    id: id(),
    jobId: integer('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<ExpenseKind>().notNull(),
    amountCents: integer('amount_cents').notNull(),
    reimbursable: bool('reimbursable').notNull().default(false),
    note: text('note'),
  },
  (t) => [index('expenses_job').on(t.jobId)],
);

// ---------------- Invoices ----------------

export type InvoiceKind = 'invoice' | 'reconciliation';
/**
 * Stored status. Ready to send / Ready to submit / Partially paid / Paid / Overdue are derived (services/invoiceStatus).
 * - invoice: draft → finalized (number given, lines frozen) → sent → (closed_short)
 * - reconciliation: draft (= Open) → submitted → (closed_short)
 */
export type InvoiceStoredStatus = 'draft' | 'finalized' | 'sent' | 'submitted' | 'closed_short';

export const invoices = sqliteTable(
  'invoices',
  {
    id: id(),
    agencyId: integer('agency_id')
      .notNull()
      .references(() => agencies.id),
    kind: text('kind').$type<InvoiceKind>().notNull(),
    periodStart: text('period_start').$type<LocalDate>().notNull(),
    periodEnd: text('period_end').$type<LocalDate>().notNull(),
    /** Base number "LKS-101", given on Finalize; null for a Draft never finalized and for a Reconciliation period. */
    number: text('number'),
    /** 0 = original; Reopen of a sent invoice → 1, 2… (shown "LKS-101-R1"). */
    revision: integer('revision').notNull().default(0),
    status: text('status').$type<InvoiceStoredStatus>().notNull().default('draft'),
    issuedOn: text('issued_on').$type<LocalDate>(),
    dueOn: text('due_on').$type<LocalDate>(),
    submittedOn: text('submitted_on').$type<LocalDate>(),
    portalRef: text('portal_ref'),
    /** Sum of the lines (kept in step with invoice_lines). */
    totalCents: integer('total_cents').notNull().default(0),
    note: text('note'),
    /** User-edited "Explanation of charges"; null = generated. */
    explanation: text('explanation'),
    includeExplanation: bool('include_explanation').notNull().default(true),
    /** Unpaid amount when closed as short-paid. */
    closedShortCents: integer('closed_short_cents'),
    /** Relative to the document directory ('invoices/LKS-101.pdf'). */
    pdfPath: text('pdf_path'),
    createdAt: text('created_at').notNull().default(now),
    isSample: isSample(),
  },
  (t) => [index('invoices_agency_period').on(t.agencyId, t.periodStart)],
);

export const invoiceLines = sqliteTable(
  'invoice_lines',
  {
    id: id(),
    invoiceId: integer('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    /** Null only for a line typed by hand (none in 1.0). */
    jobId: integer('job_id').references(() => jobs.id, { onDelete: 'set null' }),
    group: text('group').$type<LineGroup>().notNull(),
    /** Optional fixed text; null = the screen / PDF formats it from the fields below and the job. */
    description: text('description'),
    minutes: integer('minutes'),
    rateCents: integer('rate_cents'),
    milesTenths: integer('miles_tenths'),
    expenseKind: text('expense_kind').$type<ExpenseKind>(),
    amountCents: integer('amount_cents').notNull(),
    tags: json<LineTag[]>('tags').notNull().default([]),
    /** "Line note" (≤ 200 chars, printed under the line). */
    note: text('note'),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [index('invoice_lines_invoice').on(t.invoiceId)],
);

export type PaymentMethod = 'direct_deposit' | 'check' | 'zelle' | 'paypal' | 'other';

export const payments = sqliteTable(
  'payments',
  {
    id: id(),
    invoiceId: integer('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    receivedOn: text('received_on').$type<LocalDate>().notNull(),
    amountCents: integer('amount_cents').notNull(),
    method: text('method').$type<PaymentMethod>().notNull(),
    reference: text('reference'),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [index('payments_invoice').on(t.invoiceId), index('payments_received').on(t.receivedOn)],
);

// ---------------- CEU, holidays, settings ----------------

export type CeuCategory = 'PS' | 'GS';

export const ceuEntries = sqliteTable('ceu_entries', {
  id: id(),
  title: text('title').notNull(),
  provider: text('provider'),
  date: text('date').$type<LocalDate>().notNull(),
  /** 0.6 CEU = 6. */
  ceusTenths: integer('ceus_tenths').notNull(),
  category: text('category').$type<CeuCategory>().notNull(),
  note: text('note'),
  isSample: isSample(),
});

export const holidays = sqliteTable(
  'holidays',
  {
    id: id(),
    date: text('date').$type<LocalDate>().notNull(),
    name: text('name').notNull(),
    enabled: bool('enabled').notNull().default(true),
  },
  (t) => [uniqueIndex('holidays_date').on(t.date)],
);

/** Key → JSON value (repos/settings.ts lists the keys and defaults). */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
