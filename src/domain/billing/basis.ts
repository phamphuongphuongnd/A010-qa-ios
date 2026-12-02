import { divHalfUp } from '../money';
import { dateOf, MINUTES_PER_DAY, spanMinutes, toAbsMinutes } from '../time';
import type { CancellationTier, JobInput, LocalDate, LocalDateTime, Minutes, RateProfile } from '../types';

export type BillingContext = { holidays: ReadonlySet<LocalDate> };

/**
 * The time a Job is billed on: Actual time for a completed Job (ADR 0001), Booked time for a cancellation / no-show (§3.5).
 * `spanMinutes` = minutes the service covers before any cancellation percent: max(rounded actual, Minimum) or
 * max(booked, Minimum). The minutes added by rounding / Minimum sit at the END of the Job (§3.4).
 */
export type BillingBasis = {
  start: LocalDateTime;
  startAbs: number;
  startDate: LocalDate;
  /** Completed: actual minutes worked; otherwise booked minutes. */
  workedMinutes: Minutes;
  /** Completed only: actual rounded up to the increment. */
  roundedMinutes: Minutes;
  spanMinutes: Minutes;
  minimumApplied: boolean;
  rounded: boolean;
  /** Percent of `spanMinutes` paid: 100 for completed, the tier for a cancellation, the no-show percent. */
  percent: number;
  /** Cancelled only. */
  notice?: { minutes: Minutes; tier: CancellationTier; tierIndex: number };
};

/** Rounds actual minutes up to the increment (0 = no rounding, §3.3). */
export function roundUpMinutes(minutes: Minutes, increment: 0 | 15 | 30 | 60): Minutes {
  if (increment === 0 || minutes % increment === 0) return minutes;
  return (Math.floor(minutes / increment) + 1) * increment;
}

/** Tiers sorted longest notice first. */
export function sortedTiers(tiers: readonly CancellationTier[]): CancellationTier[] {
  return [...tiers].sort((a, b) => b.minNoticeHours - a.minNoticeHours);
}

/**
 * Cancellation tier for a notice: the first tier (longest first) whose lower bound the notice reaches — a boundary is
 * "≥" (exactly 48 h falls in "48 h or more", §3.5). A notice below every bound (told after the start) uses the last tier.
 */
export function tierForNotice(tiers: readonly CancellationTier[], noticeMinutes: Minutes): { tier: CancellationTier; index: number } {
  const sorted = sortedTiers(tiers);
  if (sorted.length === 0) return { tier: { minNoticeHours: 0, percent: 100 }, index: 0 };
  const i = sorted.findIndex((t) => noticeMinutes >= t.minNoticeHours * 60);
  const index = i === -1 ? sorted.length - 1 : i;
  return { tier: sorted[index], index };
}

/** Notice in minutes: Booked start − when the interpreter was told (§3.5). */
export function noticeMinutes(bookedStart: LocalDateTime, noticeAt: LocalDateTime): Minutes {
  return toAbsMinutes(bookedStart) - toAbsMinutes(noticeAt);
}

export function billingBasis(job: JobInput, profile: RateProfile): BillingBasis {
  const o = job.outcome;
  const min = profile.minimumMinutes;
  if (o.kind === 'completed') {
    const worked = spanMinutes(o.actualStart, o.actualEnd);
    const rounded = roundUpMinutes(worked, profile.roundingMinutes);
    const span = Math.max(rounded, min);
    return {
      start: o.actualStart,
      startAbs: toAbsMinutes(o.actualStart),
      startDate: dateOf(o.actualStart),
      workedMinutes: worked,
      roundedMinutes: rounded,
      spanMinutes: span,
      minimumApplied: min > rounded,
      rounded: rounded > worked,
      percent: 100,
    };
  }
  const booked = spanMinutes(job.bookedStart, job.bookedEnd);
  const base: BillingBasis = {
    start: job.bookedStart,
    startAbs: toAbsMinutes(job.bookedStart),
    startDate: dateOf(job.bookedStart),
    workedMinutes: booked,
    roundedMinutes: booked,
    spanMinutes: Math.max(booked, min),
    minimumApplied: min > booked,
    rounded: false,
    percent: o.kind === 'no_show' ? profile.noShowPercent : 100,
  };
  if (o.kind === 'cancelled') {
    const n = noticeMinutes(job.bookedStart, o.noticeAt);
    const { tier, index } = tierForNotice(profile.cancellationTiers, n);
    base.percent = tier.percent;
    base.notice = { minutes: n, tier, tierIndex: index };
  }
  return base;
}

/** Minutes after midnight inside an After-hours window; from > to crosses midnight; from = to is an empty window. */
export function inWindow(minuteOfDayValue: number, fromMinute: number, toMinute: number): boolean {
  if (fromMinute === toMinute) return false;
  return fromMinute < toMinute
    ? minuteOfDayValue >= fromMinute && minuteOfDayValue < toMinute
    : minuteOfDayValue >= fromMinute || minuteOfDayValue < toMinute;
}

/** Minutes of [startAbs, startAbs + length) that fall inside the window (every day). */
export function minutesInWindow(startAbs: number, length: Minutes, fromMinute: number, toMinute: number): Minutes {
  let n = 0;
  for (let i = 0; i < length; i++) {
    const mod = (((startAbs + i) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    if (inWindow(mod, fromMinute, toMinute)) n++;
  }
  return n;
}

/** Paid minutes after the cancellation / no-show percent (half-up to a whole minute; not rounded further, §3.5). */
export function paidMinutes(minutes: Minutes, percent: number): Minutes {
  return divHalfUp(minutes * Math.round(percent * 100), 10000);
}
