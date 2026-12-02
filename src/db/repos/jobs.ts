import { and, asc, desc, eq, gte, inArray, isNotNull, lt, lte, type SQL } from 'drizzle-orm';

import type { ExpenseInput, LocalDate, LocalDateTime } from '@/domain/types';

import { expenses, jobs, type JobStatus } from '../schema';
import type { AppDb, Expense, Job, NewJob, Patch } from '../types';

export interface JobWithExpenses extends Job {
  expenses: Expense[];
}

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

function where(f: JobFilter): SQL | undefined {
  const c: SQL[] = [];
  if (f.from) c.push(gte(jobs.bookedStart, `${f.from}T00:00`));
  if (f.to) c.push(lte(jobs.bookedStart, `${f.to}T23:59`));
  if (f.agencyId !== undefined) c.push(eq(jobs.agencyId, f.agencyId));
  if (f.w2Id !== undefined) c.push(eq(jobs.w2Id, f.w2Id));
  if (f.statuses?.length) c.push(inArray(jobs.status, f.statuses));
  if (f.startsBefore) c.push(lt(jobs.bookedStart, f.startsBefore));
  return c.length ? and(...c) : undefined;
}

/** S-07 list: newest booked start first (`order: 'asc'` for Today / upcoming lists). */
export function listJobs(db: AppDb, filter: JobFilter = {}, order: 'asc' | 'desc' = 'desc'): Job[] {
  const by = order === 'asc' ? [asc(jobs.bookedStart), asc(jobs.id)] : [desc(jobs.bookedStart), desc(jobs.id)];
  return db.select().from(jobs).where(where(filter)).orderBy(...by).all();
}

export function getJob(db: AppDb, id: number): Job | null {
  return db.select().from(jobs).where(eq(jobs.id, id)).get() ?? null;
}

export function listExpenses(db: AppDb, jobId: number): Expense[] {
  return db.select().from(expenses).where(eq(expenses.jobId, jobId)).orderBy(asc(expenses.id)).all();
}

export function getJobWithExpenses(db: AppDb, id: number): JobWithExpenses | null {
  const j = getJob(db, id);
  return j ? { ...j, expenses: listExpenses(db, id) } : null;
}

export function jobsOnInvoice(db: AppDb, invoiceId: number): Job[] {
  return db.select().from(jobs).where(eq(jobs.invoiceId, invoiceId)).orderBy(asc(jobs.bookedStart), asc(jobs.id)).all();
}

/**
 * Today "Needs closing": upcoming jobs whose booked end has passed. Booked end may be earlier than its start (ends the
 * next day), so it is compared on the screen-independent rule here.
 */
export function listNeedsClosing(db: AppDb, now: LocalDateTime): Job[] {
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
  const { id } = db.insert(jobs).values(data).returning({ id: jobs.id }).get();
  replaceExpenses(db, id, exp);
  return id;
}

export function updateJobRow(db: AppDb, id: number, patch: Patch<NewJob>): void {
  db.update(jobs)
    .set({ ...patch, updatedAt: new Date().toISOString().slice(0, 19) + 'Z' })
    .where(eq(jobs.id, id))
    .run();
}

export function replaceExpenses(db: AppDb, jobId: number, exp: ExpenseInput[]): void {
  db.delete(expenses).where(eq(expenses.jobId, jobId)).run();
  if (exp.length) {
    db.insert(expenses)
      .values(exp.map((e) => ({ jobId, kind: e.kind, amountCents: e.amountCents, reimbursable: e.reimbursable, note: e.note ?? null })))
      .run();
  }
}

export function deleteJobRow(db: AppDb, id: number): void {
  db.delete(jobs).where(eq(jobs.id, id)).run();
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
