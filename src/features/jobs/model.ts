/**
 * S2 shared job helpers (pure, no React): status chip, "Now", the "when" line of cards / rows, period labels, payer
 * names and the amount shown on a card (closed total, or the estimate of an upcoming job).
 */
import {
  addDays,
  dateOf,
  estimateJob,
  formatClock,
  formatDayDate,
  formatShortDate,
  formatTimeRange,
  minuteOfDay,
  payW2,
  spanMinutes,
  type LocalDate,
  type LocalDateTime,
  type RateProfile,
  type SurchargeKind,
} from '@/domain';

import { getAgency, getRateProfile } from '@/db/repos/agencies';
import { enabledHolidaySet } from '@/db/repos/holidays';
import { effectiveEnd, listExpenses } from '@/db/repos/jobs';
import { getW2Source } from '@/db/repos/w2';
import type { JobListItem } from '@/db/repos/jobs';
import type { AppDb, Expense, Job } from '@/db/types';
import { t } from '@/i18n';
import { toJobInput } from '@/services/jobs';
import type { ChipStatus } from '@/ui';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Upcoming and its booked end has passed → Today "Needs closing". */
export function needsClosing(job: Pick<Job, 'status' | 'bookedStart' | 'bookedEnd'>, now: LocalDateTime): boolean {
  return job.status === 'upcoming' && effectiveEnd(job.bookedStart, job.bookedEnd) <= now;
}

/** Upcoming and happening right now ("Now" chip on Today). */
export function isNow(job: Pick<Job, 'status' | 'bookedStart' | 'bookedEnd'>, now: LocalDateTime): boolean {
  return job.status === 'upcoming' && job.bookedStart <= now && now < effectiveEnd(job.bookedStart, job.bookedEnd);
}

/** product.md §5.0 job chips. A cancellation with no billed amount (0% tier, W-2) is "not billable". */
export function jobChipStatus(
  job: Pick<Job, 'status' | 'bookedStart' | 'bookedEnd' | 'totalCents'> & Partial<Pick<Job, 'billing'>>,
  now: LocalDateTime,
): ChipStatus {
  switch (job.status) {
    case 'upcoming':
      return needsClosing(job, now) ? 'needs_closing' : 'upcoming';
    case 'completed':
      return 'completed';
    case 'no_show':
      return 'no_show';
    case 'cancelled': {
      // List rows (JobSummary) carry no billing: a billable cancellation always has an amount.
      const billable = job.billing ? job.billing.billable : job.totalCents > 0;
      return billable ? 'cancelled_billable' : 'cancelled_unbilled';
    }
  }
}

/** "10:00 AM – 12:00 PM", "8:00 – 9:00 AM", "10:00 PM – 2:00 AM (+1 day)" (spaced dash of the cards). */
export function timeRange(start: LocalDateTime, end: LocalDateTime): string {
  return formatTimeRange(start, end).replace('–', ' – ');
}

/** Assignment type label (i18n). */
export const typeLabel = (type: Job['type']) => t(`jobs:types.${type}`);

/**
 * Card / row line: "Tue, Dec 1 · 10:00 AM – 12:00 PM · Community". `date: false` drops the day (Today section, day
 * groups of S-07). W-2 shifts carry no assignment type (mockup S-02 / S-07).
 */
export function jobWhen(job: Pick<Job, 'bookedStart' | 'bookedEnd' | 'type' | 'w2Id'>, opts: { date: boolean }): string {
  const parts = [timeRange(job.bookedStart, job.bookedEnd)];
  if (opts.date) parts.unshift(formatDayDate(dateOf(job.bookedStart)));
  if (job.w2Id === null) parts.push(typeLabel(job.type));
  return parts.join(' · ');
}

/** Short period label: "Nov 16–29", "Nov 30–Dec 13", a whole month "Nov 2026", one day "Nov 17". */
export function shortPeriod(start: LocalDate, end: LocalDate): string {
  const [ys, ms, ds] = start.split('-').map(Number);
  const [ye, me, de] = end.split('-').map(Number);
  if (start === end) return formatShortDate(start);
  if (ds === 1 && ys === ye && ms === me && addDays(end, 1).slice(8) === '01') return `${MONTHS[ms - 1]} ${ys}`;
  if (ms === me && ys === ye) return `${MONTHS[ms - 1]} ${ds}–${de}`;
  return `${MONTHS[ms - 1]} ${ds}–${MONTHS[me - 1]} ${de}`;
}

/** "Lakeside" from "Lakeside Interpreting" — the short name of snackbars and sheet subtitles. */
export function shortName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export interface PayerInfo {
  kind: 'agency' | 'w2';
  id: number;
  name: string;
  color: string;
  portal: boolean;
}

/** The agency or W-2 source of a job (archived ones too — old jobs keep their payer). */
export function payerOf(db: AppDb, job: Pick<Job, 'agencyId' | 'w2Id'>): PayerInfo | null {
  if (job.agencyId !== null) {
    const a = getAgency(db, job.agencyId);
    return a ? { kind: 'agency', id: a.id, name: a.name, color: a.color, portal: a.isPortal } : null;
  }
  if (job.w2Id !== null) {
    const w = getW2Source(db, job.w2Id);
    return w ? { kind: 'w2', id: w.id, name: w.name, color: w.color, portal: false } : null;
  }
  return null;
}

/** Amount of a card / row: `cents` null → "—" (not billable). `est` = estimate (upcoming, and every W-2 amount). */
export interface JobAmount {
  cents: number | null;
  est: boolean;
}

/**
 * One reader for many cards: caches each agency's Rate profile, each W-2 wage and the holiday list for a render pass.
 * A closed job shows its stored total; an upcoming job its estimate (completed at booked times, current rules).
 */
export function makeAmountReader(db: AppDb): (job: JobListItem, expenses?: Expense[]) => JobAmount {
  const profiles = new Map<number, RateProfile | null>();
  const wages = new Map<number, number | null>();
  let holidays: ReadonlySet<string> | null = null;
  const profile = (id: number) => {
    if (!profiles.has(id)) {
      try {
        profiles.set(id, getRateProfile(db, id));
      } catch {
        profiles.set(id, null);
      }
    }
    return profiles.get(id) ?? null;
  };
  const wage = (id: number) => {
    if (!wages.has(id)) wages.set(id, getW2Source(db, id)?.wageCents ?? null);
    return wages.get(id) ?? null;
  };
  return (job, expenses) => {
    if (job.w2Id !== null) {
      if (job.status !== 'upcoming') return { cents: job.totalCents, est: true };
      const w = wage(job.w2Id);
      return { cents: w === null ? null : payW2(job.bookedStart, job.bookedEnd, w), est: true };
    }
    if (job.status === 'cancelled') return { cents: job.totalCents > 0 ? job.totalCents : null, est: false };
    if (job.status !== 'upcoming') return { cents: job.totalCents, est: false };
    if (job.agencyId === null) return { cents: null, est: true };
    const p = profile(job.agencyId);
    if (!p) return { cents: null, est: true };
    holidays ??= enabledHolidaySet(db);
    try {
      const billing = estimateJob(toJobInput(job, expenses ?? listExpenses(db, job.id)), p, { holidays });
      return { cents: billing.totalCents, est: true };
    } catch {
      return { cents: null, est: true };
    }
  };
}

/** Tap on a surcharge chip: Auto → the opposite set by you → back to Auto. */
export function toggleOverride(
  overrides: Partial<Record<SurchargeKind, 'on' | 'off'>>,
  kind: SurchargeKind,
  auto: boolean,
): Partial<Record<SurchargeKind, 'on' | 'off'>> {
  const next = { ...overrides };
  if (next[kind]) delete next[kind];
  else next[kind] = auto ? 'off' : 'on';
  return next;
}

/** S-06 "ran long" card (realism E2): how far a completed agency job went past its booked time, and when the agency was told. */
export interface OverrunInfo {
  /** Actual minus booked minutes (≤ 0 when only the "told" stamp is left to show). */
  minutes: number;
  toldAt: LocalDateTime | null;
}

/**
 * The card shows for a completed agency (non-W-2) job whose Actual time is longer than the Booked time and the agency was
 * not told yet, and — to offer Undo — for one already marked as told. Anything else → null.
 */
export function overrunInfo(job: Pick<Job, 'w2Id' | 'status' | 'bookedStart' | 'bookedEnd' | 'actualStart' | 'actualEnd' | 'overrunToldAt'>): OverrunInfo | null {
  if (job.w2Id !== null || job.status !== 'completed' || !job.actualStart || !job.actualEnd) return null;
  const minutes = spanMinutes(job.actualStart, job.actualEnd) - spanMinutes(job.bookedStart, job.bookedEnd);
  if (job.overrunToldAt) return { minutes, toldAt: job.overrunToldAt };
  return minutes > 0 ? { minutes, toldAt: null } : null;
}

/** S-06 "Entered in the agency portal" row: a closed, billable job of an agency that uses its own portal. */
export function portalRowVisible(job: Pick<Job, 'w2Id' | 'status' | 'billing'>, agencyIsPortal: boolean): boolean {
  return agencyIsPortal && job.w2Id === null && job.status !== 'upcoming' && job.billing?.billable === true;
}

/** "Dec 2 · 3:40 PM" — the moment the agency was told. */
export function toldAtText(at: LocalDateTime): string {
  return `${formatShortDate(dateOf(at))} · ${formatClock(minuteOfDay(at))}`;
}
