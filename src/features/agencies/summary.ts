/**
 * One-line summaries of the six Rate profile pages on S-09 ("$55 base · Medical $60 · Legal $70 · Team $50") and the
 * small texts of the pages (billing cycle, hours example). Money / time formatting from @/domain, words from i18n.
 */
import {
  ASSIGNMENT_TYPE_LABEL,
  formatDayDate,
  formatDuration,
  formatHours,
  formatPercent,
  formatUsdShort,
  invoiceNumber,
  payTermsShort,
  roundUpMinutes,
  sortedTiers,
  tierBand,
  WEEKDAY_NAMES,
} from '@/domain';
import { ASSIGNMENT_TYPES, type BillingCycle, type RateProfile } from '@/domain/types';
import { t } from '@/i18n';
import type { AgencySection } from '@/routes';

const SEP = ' · ';

export function ratesSummary(p: RateProfile): string {
  const parts = [t('agencies:summary.base', { rate: formatUsdShort(p.baseRateCents) })];
  for (const type of ASSIGNMENT_TYPES) {
    const c = p.typeRatesCents[type];
    if (c !== undefined) parts.push(`${ASSIGNMENT_TYPE_LABEL[type]} ${formatUsdShort(c)}`);
  }
  if (p.teamRateCents !== null) parts.push(t('agencies:summary.team', { rate: formatUsdShort(p.teamRateCents) }));
  return parts.join(SEP);
}

/** "2-hour minimum", "30-minute minimum", "No minimum". */
export function minimumText(minutes: number): string {
  if (minutes <= 0) return t('agencies:summary.noMinimum');
  if (minutes < 60) return t('agencies:summary.minuteMinimum', { minutes });
  return t('agencies:summary.hourMinimum', { hours: Number((minutes / 60).toFixed(2)) });
}

export function hoursSummary(p: RateProfile): string {
  const round = p.roundingMinutes === 0 ? t('agencies:summary.noRounding') : t('agencies:summary.roundUp', { minutes: p.roundingMinutes });
  return [minimumText(p.minimumMinutes), round].join(SEP);
}

export function surchargesSummary(p: RateProfile): string {
  const on: string[] = [];
  if (p.afterHours.enabled) on.push(t('agencies:s09c.afterHours'));
  if (p.weekendHoliday.enabled) on.push(t('agencies:summary.weekendHoliday'));
  if (p.shortNotice.enabled) on.push(t('agencies:s09c.shortNotice'));
  return on.length ? on.join(SEP) : t('agencies:summary.noSurcharges');
}

export function cancellationsSummary(p: RateProfile): string {
  const tiers = sortedTiers(p.cancellationTiers);
  return tiers
    .map((tier, i) => `${tierBand(tiers, i, 'short')} ${tier.percent === 0 ? t('agencies:summary.free') : formatPercent(tier.percent)}`)
    .join(SEP);
}

export function travelSummary(p: RateProfile): string {
  const parts: string[] = [];
  if (p.mileage.enabled) {
    const rate = `${formatUsdShort(p.mileage.perMileCents)}/mi`;
    parts.push(p.mileage.freeMiles > 0 ? t('agencies:summary.mileageOver', { rate, miles: p.mileage.freeMiles }) : rate);
  }
  if (p.travelTime.enabled) parts.push(t('agencies:summary.travelTime'));
  if (p.reimburseParkingTollsByDefault) parts.push(t('agencies:summary.parkingTolls'));
  return parts.length ? parts.join(SEP) : t('agencies:summary.noTravel');
}

/** "Every 2 weeks · from Mon, Nov 2", "Weekly · from Monday", "Twice a month (1st–15th, 16th–end)". */
export function cycleLabel(c: BillingCycle): string {
  switch (c.kind) {
    case 'per_job':
      return t('agencies:cycle.per_job');
    case 'weekly':
      return t('agencies:cycle.weeklyFrom', { day: WEEKDAY_NAMES[c.weekStartsOn] });
    case 'biweekly':
      return t('agencies:cycle.biweeklyFrom', { date: formatDayDate(c.anchorDate) });
    case 'semi_monthly':
      return t('agencies:cycle.semi_monthly');
    case 'monthly':
      return t('agencies:cycle.monthly');
  }
}

/** Short cycle name: "Every 2 weeks". */
export const cycleName = (c: BillingCycle) => t(`agencies:cycle.${c.kind}`);

export function invoicingSummary(p: RateProfile, portal: boolean): string {
  const net = payTermsShort(p.billing.netDays, p.billing.paySchedule);
  if (portal) return [t('agencies:summary.portal'), cycleName(p.billing.cycle), net].join(SEP);
  const next = t('agencies:summary.nextNumber', { number: invoiceNumber(p.billing.prefix, p.billing.nextNumber, 0) });
  return [cycleName(p.billing.cycle), net, next].join(SEP);
}

export function sectionSummary(section: AgencySection, p: RateProfile, portal: boolean): string {
  switch (section) {
    case 'rates':
      return ratesSummary(p);
    case 'hours':
      return hoursSummary(p);
    case 'surcharges':
      return surchargesSummary(p);
    case 'cancellations':
      return cancellationsSummary(p);
    case 'travel':
      return travelSummary(p);
    case 'invoicing':
      return invoicingSummary(p, portal);
  }
}

/** Billed minutes of a completed job of `worked` minutes under these Hours rules (S-09b live example). */
export function billedMinutes(worked: number, minimumMinutes: number, rounding: 0 | 15 | 30 | 60): number {
  return Math.max(roundUpMinutes(worked, rounding), minimumMinutes);
}

/**
 * S-09b example: "A 1 h 10 min job bills 2.0 h" + "1 h 10 min → rounded up to 1 h 15 min → raised to the 2-hour
 * minimum." for the rules being edited.
 */
export function hoursExample(minimumMinutes: number, rounding: 0 | 15 | 30 | 60, worked = 70): { title: string; steps: string } {
  const rounded = roundUpMinutes(worked, rounding);
  const billed = Math.max(rounded, minimumMinutes);
  const steps = [formatDuration(worked)];
  if (rounded !== worked) steps.push(t('agencies:s09b.stepRounded', { duration: formatDuration(rounded) }));
  if (billed !== rounded) steps.push(t('agencies:s09b.stepMinimum', { minimum: minimumText(minimumMinutes).toLowerCase() }));
  if (steps.length === 1) steps.push(t('agencies:s09b.stepAsWorked'));
  return {
    title: t('agencies:s09b.example', { worked: formatDuration(worked), billed: formatHours(billed) }),
    steps: `${steps.join(' → ')}.`,
  };
}
