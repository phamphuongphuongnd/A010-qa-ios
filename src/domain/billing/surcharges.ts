import { percentBp } from '../money';
import { dayOfWeek, minuteOfDay, toAbsMinutes } from '../time';
import type { AssignmentType, Cents, JobInput, RateProfile, SurchargeAmount, SurchargeKind } from '../types';
import { SURCHARGE_KINDS } from '../types';
import { type BillingBasis, type BillingContext, billingBasis, inWindow, minutesInWindow } from './basis';

/** One Surcharge chip on a Job (§3.4: "Auto · On" / "Auto · Off", or "Set by you"). Only kinds enabled in the profile. */
export type SurchargeState = {
  kind: SurchargeKind;
  /** What the Auto rule says. */
  auto: boolean;
  override: 'on' | 'off' | null;
  /** In effect after the override. */
  on: boolean;
  source: 'auto' | 'user';
};

/** Is the Saturday / Sunday / holiday rule met on this calendar date? Weekend + holiday on one day counts once. */
export function isWeekendOrHoliday(date: string, holidays: ReadonlySet<string>): boolean {
  const dow = dayOfWeek(date);
  return dow === 0 || dow === 6 || holidays.has(date);
}

function autoRule(kind: SurchargeKind, job: JobInput, profile: RateProfile, basis: BillingBasis, ctx: BillingContext): boolean {
  switch (kind) {
    case 'after_hours': {
      const r = profile.afterHours;
      if (r.appliesTo === 'whole_job') return inWindow(minuteOfDay(basis.start), r.fromMinute, r.toMinute);
      return minutesInWindow(basis.startAbs, basis.spanMinutes, r.fromMinute, r.toMinute) > 0;
    }
    case 'weekend_holiday':
      return isWeekendOrHoliday(basis.startDate, ctx.holidays);
    case 'short_notice':
      if (job.offeredAt === null) return false;
      return toAbsMinutes(job.bookedStart) - toAbsMinutes(job.offeredAt) < profile.shortNotice.underHours * 60;
  }
}

function ruleOf(kind: SurchargeKind, profile: RateProfile): { enabled: boolean; amount: SurchargeAmount } {
  return kind === 'after_hours' ? profile.afterHours : kind === 'weekend_holiday' ? profile.weekendHoliday : profile.shortNotice;
}

export function surchargeStatesFor(job: JobInput, profile: RateProfile, basis: BillingBasis, ctx: BillingContext): SurchargeState[] {
  const out: SurchargeState[] = [];
  for (const kind of SURCHARGE_KINDS) {
    if (!ruleOf(kind, profile).enabled) continue;
    const auto = autoRule(kind, job, profile, basis, ctx);
    const override = job.surchargeOverrides[kind] ?? null;
    const on = override === null ? auto : override === 'on';
    out.push({ kind, auto, override, on, source: override === null ? 'auto' : 'user' });
  }
  return out;
}

/** Surcharge chips for a Job — what the S-03 / S-06 chips show. Throws like `billJob` on an invalid Job. */
export function surchargeStates(job: JobInput, profile: RateProfile, ctx: BillingContext): SurchargeState[] {
  return surchargeStatesFor(job, profile, billingBasis(job, profile), ctx);
}

/** Hourly before Surcharges (§3.2 steps 1–2): the type rate or base rate, replaced by the Team rate on a Team job. */
export function jobRateCents(job: Pick<JobInput, 'type' | 'team' | 'rateOverrideCents'>, profile: RateProfile): Cents {
  if (job.rateOverrideCents != null && job.rateOverrideCents > 0) return job.rateOverrideCents;
  if (job.team && profile.teamRateCents !== null) return profile.teamRateCents;
  return typeRateCents(job.type, profile);
}

export function typeRateCents(type: AssignmentType, profile: RateProfile): Cents {
  return profile.typeRatesCents[type] ?? profile.baseRateCents;
}

/**
 * Hourly with Surcharges as an exact integer in 1/10000 cent (§3.2 step 3): rate × (1 + Σ%) + Σ$/h — percents add, never
 * compound. Divide by 10000 for cents.
 */
export function hourlyScaled(rateCents: Cents, amounts: readonly SurchargeAmount[]): number {
  let bp = 0;
  let perHour = 0;
  for (const a of amounts) {
    if (a.unit === 'percent') bp += percentBp(a.percent);
    else perHour += a.cents;
  }
  return rateCents * (10000 + bp) + perHour * 10000;
}

export function surchargeAmount(kind: SurchargeKind, profile: RateProfile): SurchargeAmount {
  return ruleOf(kind, profile).amount;
}
