/**
 * Jobs: create (Upcoming or "Already done"), close (Complete / Cancelled / No-show) → Rule snapshot → billing → open
 * invoice of the agency's period (product.md §3.1, §3.8), edit, undo, delete, and the lock of jobs on a sent invoice.
 * W-2 jobs: worked minutes × wage snapshot, never on an invoice.
 */
import type { ExpenseInput, JobBilling, JobInput, JobOutcome, LocalDate, LocalDateTime, RateProfile, SurchargeKind } from '@/domain/types';

import { getAgency, getRateProfile } from '@/db/repos/agencies';
import { enabledHolidaySet } from '@/db/repos/holidays';
import { displayNumber, getInvoice } from '@/db/repos/invoices';
import { deleteJobRow, getJob, insertJob, listExpenses, replaceExpenses, setOverrunTold, setPortalEntered, updateJobRow, type JobListItem } from '@/db/repos/jobs';
import { getW2Source } from '@/db/repos/w2';
import type { AppDb, Expense, Job, NewJob } from '@/db/types';

import { ServiceError } from './errors';
import { afterJobLeft, findTarget, inTx, rebuildLines } from './invoicing';
import type { ServiceDeps } from './ports';
import { centsFor, localDateTimeOf, spanMinutes } from './time';

/** Fields of the S-03 Job form. */
export interface JobFields {
  agencyId?: number | null;
  w2Id?: number | null;
  jobNo?: string | null;
  type: JobInput['type'];
  bookedStart: LocalDateTime;
  bookedEnd: LocalDateTime;
  offeredAt?: LocalDateTime | null;
  location?: string | null;
  note?: string | null;
  team?: boolean;
  milesTenths?: number;
  travelMin?: number;
  surchargeOverrides?: Partial<Record<SurchargeKind, 'on' | 'off'>>;
  /** Terms agreed for this job only (S-03 "Special terms"): hourly replacing the agency's rate, or a flat fee for the service. */
  rateOverrideCents?: number | null;
  flatFeeCents?: number | null;
  /** Unpaid break off the Actual time. */
  unpaidBreakMin?: number;
}

/** S-04 / S-05 sheet: the outcome plus what the sheet lets the user change on the way. */
export interface CloseJobInput {
  outcome: JobOutcome;
  team?: boolean;
  milesTenths?: number;
  travelMin?: number;
  surchargeOverrides?: Partial<Record<SurchargeKind, 'on' | 'off'>>;
  unpaidBreakMin?: number;
  /** Replaces the job's expenses when given. */
  expenses?: ExpenseInput[];
  note?: string | null;
}

export interface CloseResult {
  jobId: number;
  /** Null for a W-2 job. */
  billing: JobBilling | null;
  totalCents: number;
  /** The invoice / Reconciliation period it went on; null when not billable or W-2. */
  invoiceId: number | null;
  invoiceCreated: boolean;
  earlierPeriod: boolean;
}

/** The job is on an invoice that was finalized / sent / submitted / closed → locked (S-06). */
export interface JobLock {
  invoiceId: number;
  /** "LKS-101" (null for a Reconciliation period). */
  number: string | null;
}

export function jobLock(db: AppDb, jobId: number): JobLock | null {
  const job = getJob(db, jobId);
  if (!job?.invoiceId) return null;
  const inv = getInvoice(db, job.invoiceId);
  if (!inv || inv.status === 'draft') return null;
  return { invoiceId: inv.id, number: displayNumber(inv) };
}

function assertEditable(db: AppDb, job: Job): void {
  if (jobLock(db, job.id)) throw new ServiceError('job_locked', 'Job is on a sent invoice; reopen the invoice to edit it');
}

const toExpenseInput = (e: Expense): ExpenseInput => ({ kind: e.kind, amountCents: e.amountCents, reimbursable: e.reimbursable, note: e.note ?? undefined });

/** What the engine bills: the job's columns + its outcome (an Upcoming job → completed at booked times, for "Estimated"). */
export function toJobInput(job: JobListItem, expenses: Expense[]): JobInput {
  let outcome: JobOutcome;
  if (job.status === 'cancelled') outcome = { kind: 'cancelled', noticeAt: job.cancelNoticeAt ?? job.bookedStart };
  else if (job.status === 'no_show') outcome = { kind: 'no_show' };
  else outcome = { kind: 'completed', actualStart: job.actualStart ?? job.bookedStart, actualEnd: job.actualEnd ?? job.bookedEnd };
  return {
    type: job.type,
    team: job.team,
    bookedStart: job.bookedStart,
    bookedEnd: job.bookedEnd,
    offeredAt: job.offeredAt,
    outcome,
    milesTenths: job.milesTenths,
    travelMinutes: job.travelMin,
    surchargeOverrides: job.surchargeOverrides ?? {},
    expenses: expenses.map(toExpenseInput),
    rateOverrideCents: job.rateOverrideCents,
    flatFeeCents: job.flatFeeCents,
    unpaidBreakMinutes: job.unpaidBreakMin,
  };
}

function outcomeColumns(o: JobOutcome): Pick<NewJob, 'status' | 'actualStart' | 'actualEnd' | 'cancelNoticeAt'> {
  switch (o.kind) {
    case 'completed':
      return { status: 'completed', actualStart: o.actualStart, actualEnd: o.actualEnd, cancelNoticeAt: null };
    case 'cancelled':
      return { status: 'cancelled', actualStart: null, actualEnd: null, cancelNoticeAt: o.noticeAt };
    case 'no_show':
      return { status: 'no_show', actualStart: null, actualEnd: null, cancelNoticeAt: null };
  }
}

/** Invoices to rebuild once at the end of a batch (Recalculate), instead of once per job. */
interface Pending {
  rebuild: Set<number>;
  left: Set<number>;
}

/**
 * Bills a closed job again from its columns and puts it on the right invoice. `snapshot`: 'keep' reuses the job's Rule
 * snapshot (an edit or a changed outcome never applies newer rules silently), 'fresh' copies the current Rate profile
 * (first close, another agency, "Recalculate"). The billing cycle always comes from the current profile.
 */
function settle(deps: ServiceDeps, jobId: number, snapshot: 'keep' | 'fresh', pending?: Pending): CloseResult {
  const { db, engine } = deps;
  const job = getJob(db, jobId);
  if (!job) throw new ServiceError('not_found');
  const oldInvoiceId = job.invoiceId;
  const leave = () => {
    if (oldInvoiceId === null) return;
    if (pending) pending.left.add(oldInvoiceId);
    else afterJobLeft(db, oldInvoiceId);
  };

  if (job.w2Id !== null) {
    const src = getW2Source(db, job.w2Id);
    const wage = snapshot === 'keep' && job.wageCents !== null ? job.wageCents : (src?.wageCents ?? job.wageCents ?? 0);
    const total = job.status === 'completed' ? centsFor(spanMinutes(job.actualStart ?? job.bookedStart, job.actualEnd ?? job.bookedEnd), wage) : 0;
    updateJobRow(db, jobId, { wageCents: wage, totalCents: total, billing: null, ruleSnapshot: null, invoiceId: null });
    leave();
    return { jobId, billing: null, totalCents: total, invoiceId: null, invoiceCreated: false, earlierPeriod: false };
  }

  if (job.agencyId === null) throw new ServiceError('no_payer');
  const agency = getAgency(db, job.agencyId);
  if (!agency) throw new ServiceError('not_found');
  const current = getRateProfile(db, agency.id);
  const rules: RateProfile = snapshot === 'keep' && job.ruleSnapshot ? job.ruleSnapshot : current;
  const billing = engine.billJob(toJobInput(job, listExpenses(db, jobId)), rules, { holidays: enabledHolidaySet(db) });
  const total = billing.billable ? billing.totalCents : 0;

  let target = null;
  if (billing.billable) {
    const prefer = oldInvoiceId !== null ? getInvoice(db, oldInvoiceId) : null;
    target = findTarget(deps, agency, current, job, prefer);
  }
  updateJobRow(db, jobId, { ruleSnapshot: rules, billing, totalCents: total, invoiceId: target?.invoiceId ?? null });
  if (target) {
    if (pending) pending.rebuild.add(target.invoiceId);
    else rebuildLines(db, target.invoiceId);
  }
  if (oldInvoiceId !== null && oldInvoiceId !== target?.invoiceId) leave();
  return {
    jobId,
    billing,
    totalCents: total,
    invoiceId: target?.invoiceId ?? null,
    invoiceCreated: target?.created ?? false,
    earlierPeriod: target?.earlierPeriod ?? false,
  };
}

function payerColumns(f: { agencyId?: number | null; w2Id?: number | null }): Pick<NewJob, 'agencyId' | 'w2Id'> {
  const agencyId = f.agencyId ?? null;
  const w2Id = f.w2Id ?? null;
  if ((agencyId === null) === (w2Id === null)) throw new ServiceError('no_payer', 'Choose an agency or employer');
  return { agencyId, w2Id };
}

/** S-03 Save: an Upcoming job, or with `outcome` an "Already done" job closed at once. */
export function createJob(
  deps: ServiceDeps,
  input: JobFields & { expenses?: ExpenseInput[]; outcome?: JobOutcome; isSample?: boolean },
): { jobId: number; close: CloseResult | null } {
  return inTx(deps, (d) => {
    const payer = payerColumns(input);
    const jobId = insertJob(
      d.db,
      {
        ...payer,
        jobNo: input.jobNo?.trim() || null,
        type: input.type,
        bookedStart: input.bookedStart,
        bookedEnd: input.bookedEnd,
        offeredAt: input.offeredAt ?? null,
        location: input.location ?? null,
        note: input.note ?? null,
        team: payer.w2Id !== null ? false : (input.team ?? false),
        milesTenths: input.milesTenths ?? 0,
        travelMin: input.travelMin ?? 0,
        surchargeOverrides: input.surchargeOverrides ?? {},
        rateOverrideCents: input.rateOverrideCents ?? null,
        flatFeeCents: input.flatFeeCents ?? null,
        unpaidBreakMin: input.unpaidBreakMin ?? 0,
        status: 'upcoming',
        isSample: input.isSample ?? false,
      },
      input.expenses ?? [],
    );
    const close = input.outcome ? closeJob(d, jobId, { outcome: input.outcome }) : null;
    return { jobId, close };
  });
}

/** S-04 Complete / S-05 Cancelled · No-show, and "Change outcome" of a closed job on a Draft. */
export function closeJob(deps: ServiceDeps, jobId: number, input: CloseJobInput): CloseResult {
  return inTx(deps, (d) => {
    const job = getJob(d.db, jobId);
    if (!job) throw new ServiceError('not_found');
    assertEditable(d.db, job);
    const wasUpcoming = job.status === 'upcoming';
    updateJobRow(d.db, jobId, {
      ...outcomeColumns(input.outcome),
      ...(input.team !== undefined && job.w2Id === null ? { team: input.team } : {}),
      ...(input.milesTenths !== undefined ? { milesTenths: input.milesTenths } : {}),
      ...(input.travelMin !== undefined ? { travelMin: input.travelMin } : {}),
      ...(input.surchargeOverrides !== undefined ? { surchargeOverrides: input.surchargeOverrides } : {}),
      ...(input.unpaidBreakMin !== undefined ? { unpaidBreakMin: input.unpaidBreakMin } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
      closedAt: job.closedAt ?? (d.nowIso ?? (() => new Date().toISOString()))(),
    });
    if (input.expenses) replaceExpenses(d.db, jobId, input.expenses);
    return settle(d, jobId, wasUpcoming ? 'fresh' : 'keep');
  });
}

/**
 * S-03 edit. An Upcoming job just changes; a closed one (on a Draft or on no invoice) is billed again with its Rule
 * snapshot — a new agency takes that agency's current rules. Returns the new billing for a closed job.
 */
export function updateJob(
  deps: ServiceDeps,
  jobId: number,
  patch: Partial<JobFields> & { expenses?: ExpenseInput[]; outcome?: JobOutcome },
): CloseResult | null {
  return inTx(deps, (d) => {
    const job = getJob(d.db, jobId);
    if (!job) throw new ServiceError('not_found');
    assertEditable(d.db, job);
    const { expenses, outcome, ...fields } = patch;
    const payerChanged = 'agencyId' in fields || 'w2Id' in fields;
    const payer = payerChanged ? payerColumns({ agencyId: fields.agencyId ?? null, w2Id: fields.w2Id ?? null }) : {};
    const newPayer = payerChanged && (payer.agencyId !== job.agencyId || payer.w2Id !== job.w2Id);
    const w2After = payerChanged ? (payer.w2Id ?? null) : job.w2Id;
    updateJobRow(d.db, jobId, {
      ...fields,
      ...payer,
      ...(fields.jobNo !== undefined ? { jobNo: fields.jobNo?.trim() || null } : {}),
      ...(w2After !== null ? { team: false } : {}),
      ...(outcome && job.status !== 'upcoming' ? outcomeColumns(outcome) : {}),
      ...(newPayer ? { ruleSnapshot: null, wageCents: null } : {}),
    });
    if (expenses) replaceExpenses(d.db, jobId, expenses);
    if (job.status === 'upcoming') return null;
    return settle(d, jobId, newPayer ? 'fresh' : 'keep');
  });
}

/** Snackbar "Undo" after closing: back to Upcoming, off its Draft (dropped when empty), billing cleared. */
export function reopenJob(deps: ServiceDeps, jobId: number): void {
  inTx(deps, ({ db }) => {
    const job = getJob(db, jobId);
    if (!job) throw new ServiceError('not_found');
    assertEditable(db, job);
    updateJobRow(db, jobId, {
      status: 'upcoming',
      actualStart: null,
      actualEnd: null,
      cancelNoticeAt: null,
      ruleSnapshot: null,
      billing: null,
      wageCents: null,
      totalCents: 0,
      invoiceId: null,
      closedAt: null,
    });
    if (job.invoiceId !== null) afterJobLeft(db, job.invoiceId);
  });
}

/** S-03 "Delete job" — refused (job_locked) while on a sent invoice. Its Draft is rebuilt (dropped when empty). */
export function deleteJob(deps: ServiceDeps, jobId: number): void {
  inTx(deps, ({ db }) => {
    const job = getJob(db, jobId);
    if (!job) return;
    assertEditable(db, job);
    deleteJobRow(db, jobId);
    if (job.invoiceId !== null) afterJobLeft(db, job.invoiceId);
  });
}

/** "Recalculate" after a Rate profile edit: bills the job again with the agency's current rules. */
export function recalculateJob(deps: ServiceDeps, jobId: number): CloseResult {
  return recalculateJobs(deps, [jobId])[0]!;
}

/**
 * Recalculate of many jobs in one transaction: each is billed again, then every invoice they left or joined is rebuilt
 * once (a Draft's lines were rebuilt once per job before — 9 jobs took 205 ms on the dev machine, qa/perf).
 */
export function recalculateJobs(deps: ServiceDeps, jobIds: readonly number[]): CloseResult[] {
  return inTx(deps, (d) => {
    const pending: Pending = { rebuild: new Set(), left: new Set() };
    const out = jobIds.map((jobId) => {
      const job = getJob(d.db, jobId);
      if (!job) throw new ServiceError('not_found');
      assertEditable(d.db, job);
      if (job.status === 'upcoming') throw new ServiceError('not_found', 'Job is not closed');
      return settle(d, jobId, 'fresh', pending);
    });
    for (const id of pending.rebuild) rebuildLines(d.db, id);
    for (const id of pending.left) if (!pending.rebuild.has(id)) afterJobLeft(d.db, id);
    return out;
  });
}

/**
 * S-03 / S-09 live preview ("Estimated …" / Rule preview "Try a job"): bills unsaved fields with the agency's current
 * rules (or `rules` being edited). Nothing is written.
 */
export function previewJob(
  deps: ServiceDeps,
  agencyId: number,
  fields: JobFields & { outcome?: JobOutcome; expenses?: ExpenseInput[] },
  rules?: RateProfile,
): JobBilling {
  const profile = rules ?? getRateProfile(deps.db, agencyId);
  const input: JobInput = {
    type: fields.type,
    team: fields.team ?? false,
    bookedStart: fields.bookedStart,
    bookedEnd: fields.bookedEnd,
    offeredAt: fields.offeredAt ?? null,
    outcome: fields.outcome ?? { kind: 'completed', actualStart: fields.bookedStart, actualEnd: fields.bookedEnd },
    milesTenths: fields.milesTenths ?? 0,
    travelMinutes: fields.travelMin ?? 0,
    surchargeOverrides: fields.surchargeOverrides ?? {},
    expenses: fields.expenses ?? [],
    rateOverrideCents: fields.rateOverrideCents ?? null,
    flatFeeCents: fields.flatFeeCents ?? null,
    unpaidBreakMinutes: fields.unpaidBreakMin ?? 0,
  };
  return deps.engine.billJob(input, profile, { holidays: enabledHolidaySet(deps.db) });
}

/**
 * Bookkeeping that never goes through `assertEditable`: it changes no total, line or invoice, so it works on a job of a
 * submitted period too. Only an agency job that was closed can carry it.
 */
function mustBeClosedAgencyJob(db: AppDb, jobId: number): Job {
  const job = getJob(db, jobId);
  if (!job) throw new ServiceError('not_found');
  if (job.w2Id !== null || job.status === 'upcoming') throw new ServiceError('not_found', 'Job is not a closed agency job');
  return job;
}

/** S-06 "Entered in the agency portal": `entered` stores `date` (default today), otherwise clears it. */
export function setJobPortalEntered(deps: ServiceDeps, jobId: number, entered: boolean, date?: LocalDate): void {
  inTx(deps, (d) => {
    mustBeClosedAgencyJob(d.db, jobId);
    setPortalEntered(d.db, jobId, entered ? (date ?? d.today()) : null);
  });
}

/**
 * S-15 "Mark all as entered": stamps every job in `jobIds` not entered yet with `date` (default today). Returns the ids it
 * changed — the snackbar's Undo clears exactly those (`clearJobsPortalEntered`).
 */
export function markJobsPortalEntered(deps: ServiceDeps, jobIds: readonly number[], date?: LocalDate): number[] {
  return inTx(deps, (d) => {
    const on = date ?? d.today();
    const changed: number[] = [];
    for (const id of jobIds) {
      const job = mustBeClosedAgencyJob(d.db, id);
      if (job.portalEnteredOn !== null) continue;
      setPortalEntered(d.db, id, on);
      changed.push(id);
    }
    return changed;
  });
}

export function clearJobsPortalEntered(deps: ServiceDeps, jobIds: readonly number[]): void {
  inTx(deps, (d) => {
    for (const id of jobIds) setPortalEntered(d.db, id, null);
  });
}

/** S-06 "Mark as told" (job ran over): stores `at` (default now, local) or, with `told: false`, clears it. */
export function setJobOverrunTold(deps: ServiceDeps, jobId: number, told: boolean, at?: LocalDateTime): void {
  inTx(deps, (d) => {
    mustBeClosedAgencyJob(d.db, jobId);
    setOverrunTold(d.db, jobId, told ? (at ?? localDateTimeOf(new Date())) : null);
  });
}
