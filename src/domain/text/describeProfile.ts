import { sortedTiers } from '../billing/basis';
import { formatPercent, formatRate, formatUsdShort } from '../money';
import { cycleText } from '../periods/periods';
import { formatDuration, formatWindow, WEEKDAY_NAMES } from '../time';
import type { AssignmentType, BillingCycle, CancellationTier, ExpenseKind, Minutes, PaySchedule, RateProfile, SurchargeAmount } from '../types';
import { ASSIGNMENT_TYPES } from '../types';

export const ASSIGNMENT_TYPE_LABEL: Record<AssignmentType, string> = {
  medical: 'Medical',
  legal: 'Legal',
  educational: 'Educational',
  community: 'Community',
  vri: 'VRI',
  other: 'Other',
};

export const EXPENSE_KIND_LABEL: Record<ExpenseKind, string> = {
  parking: 'Parking',
  tolls: 'Tolls',
  meals: 'Meals',
  transit: 'Transit / rideshare',
  other: 'Other',
};

export const SURCHARGE_LABEL = {
  after_hours: 'After-hours',
  weekend_holiday: 'Weekend/holiday',
  short_notice: 'Short notice',
} as const;

/** "1.5" from 90 minutes, "2" from 120. */
function hoursNumber(minutes: Minutes): string {
  return String(Number((minutes / 60).toFixed(2)));
}

/** "2-hour minimum", "1.5-hour minimum", "30-minute minimum". */
export function minimumPhrase(minutes: Minutes): string {
  return minutes < 60 ? `${minutes}-minute minimum` : `${hoursNumber(minutes)}-hour minimum`;
}

/** Miles from tenths: 120 → "12", 125 → "12.5". */
export function formatMiles(tenths: number): string {
  return String(tenths / 10);
}

/** "+$10/h" / "+25%" (short, S-09) or "+$10.00/h" (with cents, S-06). */
export function surchargeAmountText(a: SurchargeAmount, withCents = false): string {
  if (a.unit === 'percent') return `+${formatPercent(a.percent)}`;
  return `+${withCents ? formatRate(a.cents) : formatUsdShort(a.cents)}/h`;
}

/**
 * Notice band of tier `index` (tiers sorted longest first): style 'short' → "48 h+", "24–48 h", "under 24 h";
 * style 'long' → "48 h or more", "24–48 h", "under 24 h". A single 0-hour tier is "any notice".
 */
export function tierBand(tiers: readonly CancellationTier[], index: number, style: 'short' | 'long'): string {
  const sorted = sortedTiers(tiers);
  const t = sorted[index];
  if (index === 0) {
    if (t.minNoticeHours <= 0) return 'any notice';
    return style === 'short' ? `${t.minNoticeHours} h+` : `${t.minNoticeHours} h or more`;
  }
  const upper = sorted[index - 1].minNoticeHours;
  return t.minNoticeHours <= 0 ? `under ${upper} h` : `${t.minNoticeHours}–${upper} h`;
}

function cancelText(tiers: readonly CancellationTier[]): string {
  const sorted = sortedTiers(tiers);
  const parts = sorted.map((t, i) => `${tierBand(sorted, i, 'short')} ${t.percent === 0 ? 'free' : formatPercent(t.percent)}`);
  return `Cancel: ${parts.join(', ')}`;
}

/** How the agency pays, short: "Net 30", "15th & last day", "Weekly, Fri" (S-08 rows, S-09 summaries, S-12 Terms). */
export function payTermsShort(netDays: number, schedule: PaySchedule): string {
  switch (schedule.kind) {
    case 'net':
      return `Net ${netDays}`;
    case 'twice_monthly':
      return '15th & last day';
    case 'weekly':
      return `Weekly, ${WEEKDAY_NAMES[schedule.weekday].slice(0, 3)}`;
  }
}

/** The same in a sentence: "Net 30", "paid on the 15th and last day of the month", "paid on Fridays". */
export function payTermsPhrase(netDays: number, schedule: PaySchedule): string {
  switch (schedule.kind) {
    case 'net':
      return `Net ${netDays}`;
    case 'twice_monthly':
      return 'paid on the 15th and last day of the month';
    case 'weekly':
      return `paid on ${WEEKDAY_NAMES[schedule.weekday]}s`;
  }
}

function invoiceText(billing: RateProfile['billing'], portal: boolean): string {
  const terms = payTermsPhrase(billing.netDays, billing.paySchedule);
  return portal ? `Agency portal, ${cycleText(billing.cycle)}, ${terms}` : `Invoice ${cycleText(billing.cycle)}, ${terms}`;
}

/**
 * S-09 "Rules in plain English", e.g. Lakeside: "$55/h · Medical $60 · Legal $70 · Team $50/h · 2-hour minimum, rounded up
 * to 15 min · After-hours 6 PM–7 AM +$10/h · … · Invoice every 2 weeks, Net 30".
 */
export function describeProfile(profile: RateProfile, opts: { portal?: boolean } = {}): string {
  const p = profile;
  const parts: string[] = [`${formatUsdShort(p.baseRateCents)}/h`];
  for (const t of ASSIGNMENT_TYPES) {
    const c = p.typeRatesCents[t];
    if (c !== undefined) parts.push(`${ASSIGNMENT_TYPE_LABEL[t]} ${formatUsdShort(c)}`);
  }
  if (p.teamRateCents !== null) parts.push(`Team ${formatUsdShort(p.teamRateCents)}/h`);

  const min = p.minimumMinutes > 0 ? minimumPhrase(p.minimumMinutes) : 'No minimum';
  parts.push(`${min}, ${p.roundingMinutes === 0 ? 'no rounding' : `rounded up to ${p.roundingMinutes} min`}`);
  if (p.vriMinimumMinutes !== null) parts.push(`VRI ${p.vriMinimumMinutes > 0 ? minimumPhrase(p.vriMinimumMinutes) : 'no minimum'}`);
  if (p.earlyFinish === 'booked') parts.push('Booked time paid when a job ends early');

  const ah = p.afterHours;
  if (ah.enabled) {
    const only = ah.appliesTo === 'hours_in_window' ? ' (only hours in window)' : '';
    parts.push(`After-hours ${formatWindow(ah.fromMinute, ah.toMinute)} ${surchargeAmountText(ah.amount)}${only}`);
  }
  if (p.weekendHoliday.enabled) parts.push(`Weekend/holiday ${surchargeAmountText(p.weekendHoliday.amount)}`);
  if (p.shortNotice.enabled) {
    parts.push(`Short notice (under ${p.shortNotice.underHours} h) ${surchargeAmountText(p.shortNotice.amount)}`);
  }

  if (p.cancellationTiers.length) parts.push(cancelText(p.cancellationTiers) + (p.cancellationClock === 'weekdays' ? ' (weekdays only)' : ''));
  parts.push(`No-show ${formatPercent(p.noShowPercent)}`);
  if (p.payTravelOnLateCancel) parts.push('Travel paid on late cancellations');

  if (p.mileage.enabled) {
    const free = p.mileage.freeMiles > 0 ? ` over ${p.mileage.freeMiles} mi round trip` : '';
    parts.push(`Mileage ${formatUsdShort(p.mileage.perMileCents)}/mi${free}`);
  }
  if (p.travelTime.enabled) {
    const pay = p.travelTime.pay;
    const rate = pay.unit === 'percent_of_rate' ? `${formatPercent(pay.percent)} of rate` : `${formatUsdShort(pay.cents)}/h`;
    const free = p.travelTime.freeMinutes > 0 ? ` after ${formatDuration(p.travelTime.freeMinutes)}` : '';
    const round = p.travelTime.roundingMinutes > 0 ? `, rounded up to ${p.travelTime.roundingMinutes} min` : '';
    const toward = p.travelCountsTowardMinimum ? ', counts toward the minimum' : '';
    parts.push(`Travel time ${rate}${free}${round}${toward}`);
  }

  parts.push(invoiceText(p.billing, opts.portal ?? false));
  if (p.billing.submitWithinDays !== null) parts.push(`Submit within ${p.billing.submitWithinDays} days of the job`);
  return parts.join(' · ');
}

const CYCLE_SHORT: Record<BillingCycle['kind'], string> = {
  per_job: 'Per job',
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
  semi_monthly: 'Twice a month',
  monthly: 'Monthly',
};

/** S-08 list row: "$55/h · 2 h min · Every 2 weeks, Net 30" (mockup wording). */
export function profileSummaryLine(profile: RateProfile): string {
  const min = profile.minimumMinutes > 0 ? `${hoursNumber(profile.minimumMinutes)} h min` : 'No minimum';
  return `${formatUsdShort(profile.baseRateCents)}/h · ${min} · ${CYCLE_SHORT[profile.billing.cycle.kind]}, ${payTermsShort(profile.billing.netDays, profile.billing.paySchedule)}`;
}
