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
  /** The Minimum in effect for this Job (VRI minimum, less paid travel when travel counts toward it). */
  minimumMinutes: Minutes;
  /** Completed only: the Booked time (not the Actual time or the Minimum) set the billed minutes (`earlyFinish: 'booked'`). */
  bookedApplied: boolean;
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

/** Minutes of [fromAbs, toAbs) that fall on Monday–Friday. A span that is empty or reversed returns `toAbs − fromAbs`. */
export function weekdayMinutesBetween(fromAbs: number, toAbs: number): Minutes {
  if (toAbs <= fromAbs) return toAbs - fromAbs;
  let sum = 0;
  for (let day = Math.floor(fromAbs / MINUTES_PER_DAY); day <= Math.floor((toAbs - 1) / MINUTES_PER_DAY); day++) {
    const dow = (day + 4) % 7; // 1970-01-01 was a Thursday
    if (dow === 0 || dow === 6) continue;
    sum += Math.min(toAbs, (day + 1) * MINUTES_PER_DAY) - Math.max(fromAbs, day * MINUTES_PER_DAY);
  }
  return sum;
}

/**
 * Notice in minutes: Booked start − when the interpreter was told (§3.5). `weekdays` counts only Monday–Friday hours
 * (agencies that count business days; holidays are not skipped).
 */
export function noticeMinutes(bookedStart: LocalDateTime, noticeAt: LocalDateTime, clock: 'calendar' | 'weekdays' = 'calendar'): Minutes {
  const from = toAbsMinutes(noticeAt);
  const to = toAbsMinutes(bookedStart);
  return clock === 'weekdays' ? weekdayMinutesBetween(from, to) : to - from;
}

/** The Minimum for a Job's assignment type: a VRI job may have its own (`vriMinimumMinutes`). */
export function minimumFor(job: Pick<JobInput, 'type'>, profile: RateProfile): Minutes {
  return job.type === 'vri' && profile.vriMinimumMinutes !== null ? profile.vriMinimumMinutes : profile.minimumMinutes;
}

/** Paid travel-time minutes: round-trip minutes after the free ones, rounded up to the travel increment (0 when travel time is off). */
export function paidTravelMinutes(job: Pick<JobInput, 'travelMinutes'>, profile: RateProfile): Minutes {
  const t = profile.travelTime;
  if (!t.enabled) return 0;
  return roundUpMinutes(Math.max(0, job.travelMinutes - t.freeMinutes), t.roundingMinutes);
}

/** The Minimum less paid travel when travel counts toward it ("assignments under 2 h including travel bill 2 h"). */
function effectiveMinimum(job: JobInput, profile: RateProfile, percent: number): Minutes {
  const min = minimumFor(job, profile);
  if (!profile.travelCountsTowardMinimum) return min;
  const o = job.outcome;
  const travels = o.kind === 'completed' || o.kind === 'no_show' || (percent > 0 && profile.payTravelOnLateCancel);
  return travels ? Math.max(0, min - paidTravelMinutes(job, profile)) : min;
}

export function billingBasis(job: JobInput, profile: RateProfile): BillingBasis {
  const o = job.outcome;
  if (o.kind === 'completed') {
    const min = effectiveMinimum(job, profile, 100);
    const worked = Math.max(0, spanMinutes(o.actualStart, o.actualEnd) - (job.unpaidBreakMinutes ?? 0));
    const rounded = roundUpMinutes(worked, profile.roundingMinutes);
    // earlyFinish 'booked': ending before the Booked end still bills the Booked time (ADR 0001 amended 2026-12-04).
    const bookedFloor = profile.earlyFinish === 'booked' ? spanMinutes(job.bookedStart, job.bookedEnd) : 0;
    const span = Math.max(rounded, min, bookedFloor);
    const bookedApplied = span > rounded && bookedFloor > min;
    return {
      start: o.actualStart,
      startAbs: toAbsMinutes(o.actualStart),
      startDate: dateOf(o.actualStart),
      workedMinutes: worked,
      roundedMinutes: rounded,
      spanMinutes: span,
      minimumApplied: span > rounded && !bookedApplied,
      rounded: rounded > worked,
      minimumMinutes: min,
      bookedApplied,
      percent: 100,
    };
  }
  const booked = spanMinutes(job.bookedStart, job.bookedEnd);
  const noShow = o.kind === 'no_show';
  const noticePercent = o.kind === 'cancelled' ? tierForNotice(profile.cancellationTiers, noticeMinutes(job.bookedStart, o.noticeAt, profile.cancellationClock)).tier.percent : 100;
  const min = effectiveMinimum(job, profile, noShow ? 100 : noticePercent);
  const base: BillingBasis = {
    start: job.bookedStart,
    startAbs: toAbsMinutes(job.bookedStart),
    startDate: dateOf(job.bookedStart),
    workedMinutes: booked,
    roundedMinutes: booked,
    spanMinutes: Math.max(booked, min),
    minimumApplied: min > booked,
    rounded: false,
    minimumMinutes: min,
    bookedApplied: false,
    percent: o.kind === 'no_show' ? profile.noShowPercent : 100,
  };
  if (o.kind === 'cancelled') {
    const n = noticeMinutes(job.bookedStart, o.noticeAt, profile.cancellationClock);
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
