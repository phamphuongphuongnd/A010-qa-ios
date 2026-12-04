import { divHalfUp, percentBp } from '../money';
import { MINUTES_PER_DAY, spanMinutes } from '../time';
import type { BilledLine, Cents, JobBilling, JobInput, LineTag, LocalDateTime, Minutes, RateProfile, SurchargeKind } from '../types';
import { type BillingBasis, type BillingContext, billingBasis, inWindow, minutesInWindow, paidMinutes, paidTravelMinutes } from './basis';
import { hourlyScaled, jobRateCents, type SurchargeState, surchargeAmount, surchargeStatesFor } from './surcharges';

const SCALE = 10000;

/** Money of `minutes` at an hourly held in 1/10000 cent: round half-up(minutes × hourly ÷ 60) (§3.1). */
export function amountForMinutes(minutes: Minutes, hourlyScaledValue: number): Cents {
  return divHalfUp(minutes * hourlyScaledValue, 60 * SCALE);
}

/** Does Travel apply to this outcome (§3.5 / §3.6)? */
export function travelApplies(job: JobInput, profile: RateProfile, basis: BillingBasis): boolean {
  const o = job.outcome;
  if (o.kind === 'completed' || o.kind === 'no_show') return true;
  return basis.percent > 0 && profile.payTravelOnLateCancel;
}

/** Round-trip miles in tenths as billed (one_way entry is doubled, §3.6). */
export function roundTripTenths(milesTenths: number, profile: RateProfile): number {
  return profile.mileage.entry === 'one_way' ? milesTenths * 2 : milesTenths;
}

export function mileageLine(job: JobInput, profile: RateProfile): BilledLine | null {
  const m = profile.mileage;
  if (!m.enabled) return null;
  const paid = Math.max(0, roundTripTenths(job.milesTenths, profile) - Math.round(m.freeMiles * 10));
  if (paid === 0) return null;
  const amount = divHalfUp(paid * Math.round(m.perMileCents * 10), 100);
  return { group: 'travel', milesTenths: paid, rateCents: m.perMileCents, amountCents: amount, tags: ['mileage'] };
}

/** Travel-time hourly in 1/10000 cent: % of the Job rate WITHOUT Surcharges, or a flat $/h (§3.6). */
export function travelHourlyScaled(job: JobInput, profile: RateProfile): number {
  const p = profile.travelTime.pay;
  return p.unit === 'per_hour' ? p.cents * SCALE : jobRateCents(job, profile) * percentBp(p.percent);
}

export function travelTimeLine(job: JobInput, profile: RateProfile): BilledLine | null {
  const t = profile.travelTime;
  if (!t.enabled) return null;
  const paid = paidTravelMinutes(job, profile);
  if (paid === 0) return null;
  const hourly = travelHourlyScaled(job, profile);
  return {
    group: 'travel',
    minutes: paid,
    rateCents: hourly / SCALE,
    amountCents: amountForMinutes(paid, hourly),
    tags: ['travel_time'],
  };
}

type ServicePart = { minutes: Minutes; inWindow: boolean };

/**
 * Splits the service minutes into the plain part and the After-hours window part for "Only hours in window" (§3.4).
 * Window minutes are counted over [start, start + span) — Actual time plus the rounding / Minimum minutes placed at the end.
 */
function splitService(basis: BillingBasis, profile: RateProfile, afterHours: SurchargeState | undefined): ServicePart[] {
  const total = paidMinutes(basis.spanMinutes, basis.percent);
  const r = profile.afterHours;
  if (!afterHours?.on) return [{ minutes: total, inWindow: false }];
  if (r.appliesTo === 'whole_job') return [{ minutes: total, inWindow: true }];
  const win = minutesInWindow(basis.startAbs, basis.spanMinutes, r.fromMinute, r.toMinute);
  // Set On by the user on a Job with no minute in the window → the whole Job is after-hours.
  if (win === 0) return [{ minutes: total, inWindow: true }];
  const winPaid = paidMinutes(win, basis.percent);
  return [
    { minutes: total - winPaid, inWindow: false },
    { minutes: winPaid, inWindow: true },
  ].filter((p) => p.minutes > 0);
}

/** Does the last billed minute of the Job fall in the After-hours window? (where the Minimum / rounding minutes sit) */
function endsInWindow(basis: BillingBasis, profile: RateProfile): boolean {
  const last = basis.startAbs + basis.spanMinutes - 1;
  const mod = ((last % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return inWindow(mod, profile.afterHours.fromMinute, profile.afterHours.toMinute);
}

/**
 * Bills one closed Agency Job under a Rate profile (product.md §3.1–§3.7). Pure; throws a RangeError for a Job longer than
 * 16 hours. Lines: service (1, or 2 for "Only hours in window"), then mileage, travel time, reimbursable expenses.
 */
export function billJob(job: JobInput, profile: RateProfile, ctx: BillingContext): JobBilling {
  const basis = billingBasis(job, profile);
  const states = surchargeStatesFor(job, profile, basis, ctx);
  const surcharges = states.filter((s) => s.on).map((s) => ({ kind: s.kind, source: s.source }));

  if (job.outcome.kind === 'cancelled' && basis.percent <= 0) {
    return { billable: false, billableMinutes: 0, lines: [], totalCents: 0, surcharges };
  }

  if (job.flatFeeCents != null && job.flatFeeCents > 0) return billFlat(job, profile, basis);

  const rate = jobRateCents(job, profile);
  const active = states.filter((s) => s.on);
  const afterHours = active.find((s) => s.kind === 'after_hours');
  const others: SurchargeKind[] = active.filter((s) => s.kind !== 'after_hours').map((s) => s.kind);
  const plainHourly = hourlyScaled(rate, others.map((k) => surchargeAmount(k, profile)));
  const windowHourly = hourlyScaled(rate, [...others, 'after_hours' as const].map((k) => surchargeAmount(k, profile)));

  const outcomeTag: LineTag[] =
    job.outcome.kind === 'cancelled' ? ['late_cancel'] : job.outcome.kind === 'no_show' ? ['no_show'] : [];
  const sizeTag: LineTag[] = basis.bookedApplied ? ['booked_time'] : basis.minimumApplied ? ['minimum'] : basis.rounded ? ['rounded'] : [];
  const parts = splitService(basis, profile, afterHours);
  const split = parts.length > 1;
  const lastInWindow = split ? endsInWindow(basis, profile) : true;

  const lines: BilledLine[] = parts.map((p) => {
    const hourly = p.inWindow ? windowHourly : plainHourly;
    const kinds: SurchargeKind[] = p.inWindow ? [...others, 'after_hours'] : others;
    const holdsEnd = !split || p.inWindow === lastInWindow;
    const tags: LineTag[] = [
      ...outcomeTag,
      ...(holdsEnd ? sizeTag : []),
      ...(job.team ? (['team'] as LineTag[]) : []),
      ...(job.rateOverrideCents != null && job.rateOverrideCents > 0 ? (['rate_override'] as LineTag[]) : []),
      ...kinds,
    ];
    return { group: 'service', minutes: p.minutes, rateCents: hourly / SCALE, amountCents: amountForMinutes(p.minutes, hourly), tags };
  });

  if (travelApplies(job, profile, basis)) {
    const mi = mileageLine(job, profile);
    if (mi) lines.push(mi);
    const tt = travelTimeLine(job, profile);
    if (tt) lines.push(tt);
  }

  for (const e of job.expenses) {
    if (!e.reimbursable || e.amountCents <= 0) continue;
    lines.push({ group: 'expense', expenseKind: e.kind, amountCents: e.amountCents, tags: [] });
  }

  const billableMinutes = parts.reduce((s, p) => s + p.minutes, 0);
  return {
    billable: true,
    billableMinutes,
    lines,
    totalCents: lines.reduce((s, l) => s + l.amountCents, 0),
    surcharges,
  };
}

/**
 * A job with a negotiated flat fee (a performance, a conference): one service line = the fee (× the cancellation / no-show
 * percent, half-up to the cent). No hours, rounding, Minimum or Surcharges; travel and reimbursable expenses are billed as usual.
 */
function billFlat(job: JobInput, profile: RateProfile, basis: BillingBasis): JobBilling {
  const fee = divHalfUp((job.flatFeeCents ?? 0) * Math.round(basis.percent * 100), 10000);
  const outcomeTag: LineTag[] =
    job.outcome.kind === 'cancelled' ? ['late_cancel'] : job.outcome.kind === 'no_show' ? ['no_show'] : [];
  const lines: BilledLine[] = [{ group: 'service', amountCents: fee, tags: [...outcomeTag, 'flat_rate'] }];
  if (travelApplies(job, profile, basis)) {
    const mi = mileageLine(job, profile);
    if (mi) lines.push(mi);
    const tt = travelTimeLine(job, profile);
    if (tt) lines.push(tt);
  }
  for (const e of job.expenses) {
    if (!e.reimbursable || e.amountCents <= 0) continue;
    lines.push({ group: 'expense', expenseKind: e.kind, amountCents: e.amountCents, tags: [] });
  }
  return {
    billable: true,
    billableMinutes: basis.workedMinutes,
    lines,
    totalCents: lines.reduce((s, l) => s + l.amountCents, 0),
    surcharges: [],
  };
}

/** "Estimated" for an Upcoming Job: billed as completed at its Booked times. */
export function estimateJob(job: JobInput, profile: RateProfile, ctx: BillingContext): JobBilling {
  return billJob({ ...job, outcome: { kind: 'completed', actualStart: job.bookedStart, actualEnd: job.bookedEnd } }, profile, ctx);
}

/** W-2 pay for a shift: minutes × hourly wage, half-up to the cent (no rounding, no Minimum). */
export function payW2(start: LocalDateTime, end: LocalDateTime, wageCents: Cents): Cents {
  return divHalfUp(spanMinutes(start, end) * wageCents, 60);
}
