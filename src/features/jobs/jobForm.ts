/**
 * S-03 Job form state (pure): defaults for new / edit / duplicate, Upcoming ↔ Already done, validation (product.md
 * S-03 errors), the fields the services take, and "dirty". Times are minutes after midnight on `date`; an end earlier
 * than its start ends the next day (§3.1, label "(+1 day)").
 */
import {
  addDays,
  dateOf,
  MAX_JOB_MINUTES,
  minuteOfDay,
  type AssignmentType,
  type ExpenseInput,
  type JobOutcome,
  type LocalDate,
  type LocalDateTime,
  type SurchargeKind,
} from '@/domain';

import type { AppSettings } from '@/db/repos/settings';
import type { Expense, Job } from '@/db/types';
import type { JobFields } from '@/services/jobs';

export type FormMode = 'upcoming' | 'done';
export type PayerRef = { agencyId: number } | { w2Id: number };

export interface JobDraft {
  mode: FormMode;
  payer: PayerRef | null;
  jobNo: string;
  type: AssignmentType;
  date: LocalDate;
  start: number | null;
  end: number | null;
  /** "Already done" (and edit of a completed job). */
  actualStart: number | null;
  actualEnd: number | null;
  team: boolean;
  offeredAt: LocalDateTime | null;
  location: string;
  note: string;
  milesTenths: number | null;
  travelMin: number | null;
  expenses: ExpenseInput[];
  surchargeOverrides: Partial<Record<SurchargeKind, 'on' | 'off'>>;
  /** "Special terms" (agency jobs): hourly agreed for this job / flat fee for the service / unpaid break in minutes. */
  rateOverrideCents: number | null;
  flatFeeCents: number | null;
  unpaidBreakMin: number | null;
}

export type FieldKey = 'payer' | 'date' | 'times' | 'actual' | 'break';
export type FormErrors = Partial<Record<FieldKey, string>>;

export const LOCATION_MAX = 40;
export const NOTE_MAX = 200;
/** product.md S-03: "Date is more than a year away". */
export const MAX_DAYS_AHEAD = 365;

const pad = (n: number) => String(n).padStart(2, '0');
export const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const at = (date: LocalDate, minute: number): LocalDateTime => `${date}T${clock(minute)}`;

/** The minute after midnight of `now`, rounded up to the next whole hour (new Upcoming job). */
function nextHour(now: LocalDateTime): number {
  const m = minuteOfDay(now);
  return Math.min(23 * 60, Math.ceil((m + 1) / 60) * 60);
}

export function payerKey(p: PayerRef | null): string | null {
  if (!p) return null;
  return 'agencyId' in p ? `a${p.agencyId}` : `w${p.w2Id}`;
}

export const isW2 = (p: PayerRef | null): p is { w2Id: number } => !!p && 'w2Id' in p;

const toExpenseInput = (e: Expense): ExpenseInput => ({
  kind: e.kind,
  amountCents: e.amountCents,
  reimbursable: e.reimbursable,
  ...(e.note ? { note: e.note } : {}),
});

/**
 * A new job: last payer used, today, Upcoming → next whole hour for 2 h, Offered at = now; Already done → the 2 hours
 * before now, Offered at empty (product.md S-03).
 */
export function newDraft(opts: { now: LocalDateTime; mode: FormMode; lastPayer: AppSettings['lastPayer']; agencyId?: number | null }): JobDraft {
  const today = dateOf(opts.now);
  const start = opts.mode === 'upcoming' ? nextHour(opts.now) : Math.max(0, Math.floor(minuteOfDay(opts.now) / 60) * 60 - 120);
  const end = (start + 120) % 1440;
  const payer: PayerRef | null = opts.agencyId ? { agencyId: opts.agencyId } : (opts.lastPayer ?? null);
  return {
    mode: opts.mode,
    payer,
    jobNo: '',
    type: isW2(payer) ? 'vri' : 'medical',
    date: today,
    start,
    end,
    actualStart: start,
    actualEnd: end,
    team: false,
    offeredAt: opts.mode === 'upcoming' ? opts.now : null,
    location: '',
    note: '',
    milesTenths: null,
    travelMin: null,
    expenses: [],
    surchargeOverrides: {},
    rateOverrideCents: null,
    flatFeeCents: null,
    unpaidBreakMin: null,
  };
}

/** The form of an existing job (edit). A completed job shows its Actual time. */
export function draftFromJob(job: Job, expenses: Expense[]): JobDraft {
  const date = dateOf(job.bookedStart);
  return {
    mode: job.status === 'upcoming' ? 'upcoming' : 'done',
    payer: job.agencyId !== null ? { agencyId: job.agencyId } : job.w2Id !== null ? { w2Id: job.w2Id } : null,
    jobNo: job.jobNo ?? '',
    type: job.type,
    date,
    start: minuteOfDay(job.bookedStart),
    end: minuteOfDay(job.bookedEnd),
    actualStart: job.actualStart ? minuteOfDay(job.actualStart) : minuteOfDay(job.bookedStart),
    actualEnd: job.actualEnd ? minuteOfDay(job.actualEnd) : minuteOfDay(job.bookedEnd),
    team: job.team,
    offeredAt: job.offeredAt,
    location: job.location ?? '',
    note: job.note ?? '',
    milesTenths: job.milesTenths > 0 ? job.milesTenths : null,
    travelMin: job.travelMin > 0 ? job.travelMin : null,
    expenses: expenses.map(toExpenseInput),
    surchargeOverrides: job.surchargeOverrides ?? {},
    rateOverrideCents: job.rateOverrideCents,
    flatFeeCents: job.flatFeeCents,
    unpaidBreakMin: job.unpaidBreakMin > 0 ? job.unpaidBreakMin : null,
  };
}

/**
 * "Duplicate": same payer, type, times, team, location and note as a new Upcoming job; no job # (agencies number each
 * assignment), nothing of the outcome. A past date moves to today.
 */
export function duplicateDraft(job: Job, opts: { now: LocalDateTime }): JobDraft {
  const today = dateOf(opts.now);
  const base = draftFromJob(job, []);
  return {
    ...base,
    mode: 'upcoming',
    jobNo: '',
    date: base.date < today ? today : base.date,
    actualStart: base.start,
    actualEnd: base.end,
    offeredAt: opts.now,
    milesTenths: null,
    travelMin: null,
    expenses: [],
    surchargeOverrides: {},
    unpaidBreakMin: null,
  };
}

/** Switching the segmented control keeps everything typed; Offered at follows the mode while the user left it alone. */
export function switchMode(d: JobDraft, mode: FormMode, opts: { now: LocalDateTime; offeredTouched: boolean }): JobDraft {
  if (d.mode === mode) return d;
  const next = { ...d, mode };
  if (!opts.offeredTouched) next.offeredAt = mode === 'upcoming' ? opts.now : null;
  if (mode === 'done') {
    next.actualStart = d.start;
    next.actualEnd = d.end;
  }
  return next;
}

/** Minutes from start to end on the clock (end ≤ start → next day). */
export function spanOf(start: number, end: number): number {
  return end > start ? end - start : end + 1440 - start;
}

export const endsNextDay = (start: number | null, end: number | null) => start !== null && end !== null && end < start;

/** product.md S-03 errors (i18n keys of jobs:s03.errors). */
export function validateDraft(d: JobDraft, opts: { today: LocalDate; showActual: boolean }): FormErrors {
  const e: FormErrors = {};
  if (!d.payer) e.payer = 'payer';
  if (d.date > addDays(opts.today, MAX_DAYS_AHEAD)) e.date = 'tooFar';
  const times = (s: number | null, en: number | null): string | undefined => {
    if (s === null || en === null) return 'timeMissing';
    if (s === en) return 'endAfterStart';
    if (spanOf(s, en) > MAX_JOB_MINUTES) return 'tooLong';
    return undefined;
  };
  const booked = times(d.start, d.end);
  if (booked) e.times = booked;
  if (opts.showActual) {
    const actual = times(d.actualStart, d.actualEnd);
    if (actual) e.actual = actual;
    else if (!isW2(d.payer) && (d.unpaidBreakMin ?? 0) > 0 && d.actualStart !== null && d.actualEnd !== null && (d.unpaidBreakMin ?? 0) >= spanOf(d.actualStart, d.actualEnd)) {
      e.break = 'breakTooLong';
    }
  }
  return e;
}

export const hasErrors = (e: FormErrors) => Object.keys(e).length > 0;

const clean = (s: string) => (s.trim() ? s.trim() : null);

/** Booked start / end as stored (an end earlier than the start keeps the same date → next day, §3.1). */
export function bookedOf(d: JobDraft): { bookedStart: LocalDateTime; bookedEnd: LocalDateTime } {
  return { bookedStart: at(d.date, d.start ?? 0), bookedEnd: at(d.date, d.end ?? 0) };
}

/** Actual times on the booked date; an actual end before the actual start is the next day (same rule as booked). */
export function actualOutcome(d: JobDraft): JobOutcome {
  return { kind: 'completed', actualStart: at(d.date, d.actualStart ?? d.start ?? 0), actualEnd: at(d.date, d.actualEnd ?? d.end ?? 0) };
}

/** Fields for createJob / updateJob / previewJob. W-2: no team, no surcharges. */
export function toFields(d: JobDraft, opts: { showTravel: boolean }): JobFields {
  const w2 = isW2(d.payer);
  return {
    agencyId: d.payer && 'agencyId' in d.payer ? d.payer.agencyId : null,
    w2Id: d.payer && 'w2Id' in d.payer ? d.payer.w2Id : null,
    jobNo: clean(d.jobNo),
    type: d.type,
    ...bookedOf(d),
    offeredAt: d.offeredAt,
    location: clean(d.location)?.slice(0, LOCATION_MAX) ?? null,
    note: clean(d.note)?.slice(0, NOTE_MAX) ?? null,
    team: w2 ? false : d.team,
    ...(opts.showTravel ? { milesTenths: d.milesTenths ?? 0, travelMin: d.travelMin ?? 0 } : {}),
    surchargeOverrides: w2 ? {} : d.surchargeOverrides,
    ...(w2 ? {} : { rateOverrideCents: d.rateOverrideCents, flatFeeCents: d.flatFeeCents, unpaidBreakMin: d.unpaidBreakMin ?? 0 }),
  };
}

export function isDirty(d: JobDraft, initial: JobDraft): boolean {
  return JSON.stringify(d) !== JSON.stringify(initial);
}

/** Order of the fields on screen — Save scrolls to the first one with an error. */
export const FIELD_ORDER: FieldKey[] = ['payer', 'date', 'times', 'actual', 'break'];
export const firstError = (e: FormErrors): FieldKey | null => FIELD_ORDER.find((k) => e[k]) ?? null;
