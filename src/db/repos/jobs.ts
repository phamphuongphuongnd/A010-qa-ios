import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';

import type { ExpenseInput, LocalDate, LocalDateTime } from '@/domain/types';

import { mapperOf, marks, rawAll, rawGet, rawInsert, rawRun, rawUpdate, rawValue } from '../raw';
import { expenses, jobs, type JobStatus } from '../schema';
import type { AppDb, Expense, Job, NewJob, Patch } from '../types';

export interface JobWithExpenses extends Job {
  expenses: Expense[];
}

/**
 * A job without its two JSON blobs (Rule snapshot ~1 KB, billing): what lists need. Parsing those blobs was ~80% of the
 * time of a 3,000-job list (qa/perf).
 */
export type JobSummary = Omit<Job, 'billing' | 'ruleSnapshot'>;

/**
 * One row of the S-07 Jobs list: what the row, the filters and the "Estimated" amount of an open job need — 18 of the
 * 27 columns (3,000 jobs: 18 ms instead of 35 ms on the dev machine, qa/perf).
 */
export type JobListItem = Pick<
  Job,
  | 'id'
  | 'agencyId'
  | 'w2Id'
  | 'jobNo'
  | 'type'
  | 'bookedStart'
  | 'bookedEnd'
  | 'offeredAt'
  | 'team'
  | 'status'
  | 'actualStart'
  | 'actualEnd'
  | 'cancelNoticeAt'
  | 'milesTenths'
  | 'travelMin'
  | 'surchargeOverrides'
  | 'rateOverrideCents'
  | 'flatFeeCents'
  | 'unpaidBreakMin'
  | 'totalCents'
  | 'invoiceId'
>;

export interface JobFilter {
  /** Booked start on or after this date. */
  from?: LocalDate;
  /** Booked start on or before this date. */
  to?: LocalDate;
  agencyId?: number;
  w2Id?: number;
  statuses?: JobStatus[];
  /** Only jobs whose booked start is before this time (e.g. Needs closing). */
  startsBefore?: LocalDateTime;
}

const mapJob = mapperOf(jobs);
const mapExpense = mapperOf(expenses);

/** Every column except `billing` and `rule_snapshot`. */
const SUMMARY_COLS =
  'id, agency_id, w2_id, job_no, type, booked_start, booked_end, offered_at, location, note, team, status, actual_start, actual_end, ' +
  'cancel_notice_at, miles_tenths, travel_min, surcharge_overrides, rate_override_cents, flat_fee_cents, unpaid_break_min, overrun_told_at, portal_entered_on, ' +
  'wage_cents, total_cents, invoice_id, closed_at, created_at, updated_at, is_sample';

function where(f: JobFilter): [string, unknown[]] {
  const c: string[] = [];
  const p: unknown[] = [];
  const add = (cond: string, ...values: unknown[]) => {
    c.push(cond);
    p.push(...values);
  };
  if (f.from) add('booked_start >= ?', `${f.from}T00:00`);
  if (f.to) add('booked_start <= ?', `${f.to}T23:59`);
  if (f.agencyId !== undefined) add('agency_id = ?', f.agencyId);
  if (f.w2Id !== undefined) add('w2_id = ?', f.w2Id);
  if (f.statuses?.length) add(`status in (${marks(f.statuses.length)})`, ...f.statuses);
  if (f.startsBefore) add('booked_start < ?', f.startsBefore);
  return [c.length ? `where ${c.join(' and ')}` : '', p];
}

/** S-07 list: newest booked start first (`order: 'asc'` for Today / upcoming lists). */
export function listJobs(db: AppDb, filter: JobFilter = {}, order: 'asc' | 'desc' = 'desc'): JobSummary[] {
  const by = order === 'asc' ? 'order by booked_start asc, id asc' : 'order by booked_start desc, id desc';
  const [w, p] = where(filter);
  return rawAll(db, `select ${SUMMARY_COLS} from jobs ${w} ${by}`, p, mapJob);
}

const LIST_COLS =
  'id, agency_id, w2_id, job_no, type, booked_start, booked_end, offered_at, team, status, actual_start, actual_end, cancel_notice_at, ' +
  'miles_tenths, travel_min, surcharge_overrides, rate_override_cents, flat_fee_cents, unpaid_break_min, total_cents, invoice_id';

/** S-07 rows (newest first), same filter as `listJobs`. */
export function listJobItems(db: AppDb, filter: JobFilter = {}): JobListItem[] {
  const [w, p] = where(filter);
  return rawAll(db, `select ${LIST_COLS} from jobs ${w} order by booked_start desc, id desc`, p, mapJob);
}

/**
 * S-07 Past / All before the user scrolls far: the newest `count` jobs, rounded out to whole booked days (every job
 * on or after the day of the `count`-th newest), so no day group is cut. Fewer jobs than `count` → all of them.
 * Reading 3 years (~3 000 rows) took ~0.4 s on a Galaxy A13 (qa/perf/2026-12-02-a13-release.md).
 */
export function listRecentJobItems(db: AppDb, count: number): JobListItem[] {
  return rawAll(
    db,
    `select ${LIST_COLS} from jobs where booked_start >= coalesce((select substr(booked_start, 1, 10) from jobs ` +
      "order by booked_start desc, id desc limit 1 offset ?), '') order by booked_start desc, id desc",
    [count - 1],
    mapJob,
  );
}

export function getJob(db: AppDb, id: number): Job | null {
  return rawGet(db, 'select * from jobs where id = ?', [id], mapJob);
}

export function listExpenses(db: AppDb, jobId: number): Expense[] {
  return rawAll(db, 'select * from expenses where job_id = ? order by id', [jobId], mapExpense);
}

/** Expenses of every job on an invoice, by job id (one query instead of one per job). */
export function expensesOnInvoice(db: AppDb, invoiceId: number): Map<number, Expense[]> {
  const out = new Map<number, Expense[]>();
  for (const e of rawAll(db, 'select e.* from expenses e join jobs j on j.id = e.job_id where j.invoice_id = ? order by e.id', [invoiceId], mapExpense)) {
    const list = out.get(e.jobId);
    if (list) list.push(e);
    else out.set(e.jobId, [e]);
  }
  return out;
}

export function getJobWithExpenses(db: AppDb, id: number): JobWithExpenses | null {
  const j = getJob(db, id);
  return j ? { ...j, expenses: listExpenses(db, id) } : null;
}

export function jobsOnInvoice(db: AppDb, invoiceId: number): Job[] {
  return rawAll(db, 'select * from jobs where invoice_id = ? order by booked_start, id', [invoiceId], mapJob);
}

/** What rebuilding an invoice's lines reads: each job's id, booked start and stored billing (no Rule snapshot). */
export function jobBillingsOnInvoice(db: AppDb, invoiceId: number): Pick<Job, 'id' | 'bookedStart' | 'billing'>[] {
  return rawAll(db, 'select id, booked_start, billing from jobs where invoice_id = ? order by booked_start, id', [invoiceId], mapJob);
}

export function countJobsOnInvoice(db: AppDb, invoiceId: number): number {
  return Number(rawValue(db, 'select count(*) from jobs where invoice_id = ?', [invoiceId]));
}

/**
 * Today "Needs closing": upcoming jobs whose booked end has passed. Booked end may be earlier than its start (ends the
 * next day), so it is compared on the screen-independent rule here.
 */
export function listNeedsClosing(db: AppDb, now: LocalDateTime): JobSummary[] {
  return listJobs(db, { statuses: ['upcoming'], startsBefore: now }, 'asc').filter((j) => effectiveEnd(j.bookedStart, j.bookedEnd) <= now);
}

/** End of a span whose end may be written earlier than its start (→ next day). */
export function effectiveEnd(start: LocalDateTime, end: LocalDateTime): LocalDateTime {
  if (end > start) return end;
  // Same clock time on the next day.
  const d = new Date(`${start.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return `${d.toISOString().slice(0, 10)}T${end.slice(11, 16)}`;
}

/** Raw insert (no billing). Jobs are created through src/services/jobs.ts `createJob`. */
export function insertJob(db: AppDb, data: NewJob, exp: ExpenseInput[] = []): number {
  const id = rawInsert(db, jobs, data);
  replaceExpenses(db, id, exp);
  return id;
}

export function updateJobRow(db: AppDb, id: number, patch: Patch<NewJob>): void {
  rawUpdate(db, jobs, id, { ...patch, updatedAt: new Date().toISOString().slice(0, 19) + 'Z' });
}

export function replaceExpenses(db: AppDb, jobId: number, exp: ExpenseInput[]): void {
  rawRun(db, 'delete from expenses where job_id = ?', [jobId]);
  for (const e of exp) rawInsert(db, expenses, { jobId, kind: e.kind, amountCents: e.amountCents, reimbursable: e.reimbursable, note: e.note ?? null });
}

export function deleteJobRow(db: AppDb, id: number): void {
  rawRun(db, 'delete from jobs where id = ?', [id]);
}

/** S-03 duplicate warning: same agency + Job # already logged. */
export function findJobByNumber(db: AppDb, agencyId: number, jobNo: string, exceptId?: number): Job | null {
  const rows = db
    .select()
    .from(jobs)
    .where(and(eq(jobs.agencyId, agencyId), eq(jobs.jobNo, jobNo), isNotNull(jobs.jobNo)))
    .all();
  return rows.find((r) => r.id !== exceptId) ?? null;
}

/** Last miles logged at this location (S-04 suggestion). */
export function lastMilesAt(db: AppDb, location: string): number | null {
  const r = db
    .select({ m: jobs.milesTenths })
    .from(jobs)
    .where(and(eq(jobs.location, location), inArray(jobs.status, ['completed', 'no_show'])))
    .orderBy(desc(jobs.bookedStart))
    .get();
  return r ? r.m : null;
}

/** Closed jobs booked in [from, to] (dates), by booked start. Reports leave out the Rule snapshot (`rules: false`). */
export function closedJobsBetween(db: AppDb, from: LocalDate, to: LocalDate, opts: { rules: false }): (JobSummary & Pick<Job, 'billing'>)[];
export function closedJobsBetween(db: AppDb, from: LocalDate, to: LocalDate, opts?: { rules: true }): Job[];
export function closedJobsBetween(db: AppDb, from: LocalDate, to: LocalDate, opts: { rules: boolean } = { rules: true }): Job[] {
  const cols = opts.rules ? '*' : `${SUMMARY_COLS}, billing`;
  return rawAll(
    db,
    `select ${cols} from jobs where status != 'upcoming' and booked_start >= ? and booked_start <= ? order by booked_start, id`,
    [`${from}T00:00`, `${to}T23:59`],
    mapJob,
  );
}

export function hasAnyJob(db: AppDb): boolean {
  return rawValue(db, 'select 1 from jobs limit 1') !== undefined;
}

export function hasClosedJobs(db: AppDb): boolean {
  return rawValue(db, "select 1 from jobs where status != 'upcoming' limit 1") !== undefined;
}

/**
 * Bookkeeping only (realism G): the date the user typed this job into the agency's own portal, null to clear. Writes
 * the one column — no `updated_at`, no billing, no invoice rebuild — so it is safe on a job of a submitted period.
 */
export function setPortalEntered(db: AppDb, jobId: number, date: LocalDate | null): void {
  rawRun(db, 'update jobs set portal_entered_on = ? where id = ?', [date, jobId]);
}

/** Bookkeeping only (realism E2): when the user told the agency this job ran over its booked time, null to clear. */
export function setOverrunTold(db: AppDb, jobId: number, at: LocalDateTime | null): void {
  rawRun(db, 'update jobs set overrun_told_at = ? where id = ?', [at, jobId]);
}

/** Jobs on an invoice / portal period not marked as entered in the agency portal yet (Today "Ready to submit" row). */
export function countJobsNotEntered(db: AppDb, invoiceId: number): number {
  return Number(rawValue(db, 'select count(*) from jobs where invoice_id = ? and portal_entered_on is null', [invoiceId]));
}
