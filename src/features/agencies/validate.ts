/**
 * Checks of the agency form and each Rate profile page (product.md S-09a–f). Errors are keyed by field so a page
 * shows each under its field; Save on S-09 sends the user to the first page with an error.
 */
import type { CancellationTier, RateProfile, SurchargeAmount } from '@/domain/types';
import { ASSIGNMENT_TYPES } from '@/domain/types';
import { t } from '@/i18n';
import { AGENCY_SECTIONS, type AgencySection } from '@/routes';

import type { AgencyFields } from './draft';

export type Errors = Record<string, string>;

export const MAX_TIERS = 4;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateFields(f: AgencyFields): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = t('agencies:errors.name');
  if (f.billingEmail.trim() && !EMAIL.test(f.billingEmail.trim())) e.billingEmail = t('agencies:errors.email');
  return e;
}

function amountError(a: SurchargeAmount): string | null {
  if (a.unit === 'per_hour') return a.cents > 0 ? null : t('agencies:errors.amount');
  return a.percent > 0 && a.percent <= 100 ? null : t('agencies:errors.surchargePercent');
}

const percentOk = (p: number) => Number.isFinite(p) && p >= 0 && p <= 100;

/** Tiers as shown on S-09d (longest notice first, the last one "Less than … h"). */
export function validateTiers(tiers: readonly CancellationTier[]): Errors {
  const e: Errors = {};
  if (tiers.length === 0 || tiers.length > MAX_TIERS) e.tiers = t('agencies:errors.tierCount', { max: MAX_TIERS });
  tiers.forEach((tier, i) => {
    if (!percentOk(tier.percent)) e[`tier.${i}.percent`] = t('agencies:errors.percent');
    const notLast = i < tiers.length - 1;
    if (notLast && (!(tier.minNoticeHours > 0) || (i > 0 && !(tiers[i - 1].minNoticeHours > tier.minNoticeHours)))) {
      e[`tier.${i}.hours`] = t('agencies:errors.tierOrder');
    }
  });
  return e;
}

export function validateSection(section: AgencySection, p: RateProfile, portal: boolean): Errors {
  const e: Errors = {};
  switch (section) {
    case 'rates':
      if (!(p.baseRateCents > 0)) e.baseRate = t('agencies:errors.rate');
      for (const type of ASSIGNMENT_TYPES) {
        const c = p.typeRatesCents[type];
        if (c !== undefined && !(c > 0)) e[`type.${type}`] = t('agencies:errors.rate');
      }
      if (p.teamRateCents !== null && !(p.teamRateCents > 0)) e.teamRate = t('agencies:errors.rate');
      break;
    case 'hours':
      break;
    case 'surcharges': {
      if (p.afterHours.enabled) {
        const a = amountError(p.afterHours.amount);
        if (a) e['afterHours.amount'] = a;
        if (p.afterHours.fromMinute === p.afterHours.toMinute) e['afterHours.window'] = t('agencies:errors.window');
      }
      if (p.weekendHoliday.enabled) {
        const a = amountError(p.weekendHoliday.amount);
        if (a) e['weekendHoliday.amount'] = a;
      }
      if (p.shortNotice.enabled) {
        const a = amountError(p.shortNotice.amount);
        if (a) e['shortNotice.amount'] = a;
        if (!(p.shortNotice.underHours >= 1 && p.shortNotice.underHours <= 336)) e['shortNotice.hours'] = t('agencies:errors.noticeHours');
      }
      break;
    }
    case 'cancellations':
      Object.assign(e, validateTiers(p.cancellationTiers));
      if (!percentOk(p.noShowPercent)) e.noShow = t('agencies:errors.percent');
      break;
    case 'travel':
      if (p.mileage.enabled && !(p.mileage.perMileCents > 0)) e.perMile = t('agencies:errors.perMile');
      if (p.travelTime.enabled) {
        const pay = p.travelTime.pay;
        if (pay.unit === 'percent_of_rate' ? !(pay.percent > 0 && pay.percent <= 100) : !(pay.cents > 0)) e.travelPay = t('agencies:errors.amount');
      }
      break;
    case 'invoicing':
      if (!(Number.isInteger(p.billing.netDays) && p.billing.netDays >= 0 && p.billing.netDays <= 365)) e.netDays = t('agencies:errors.netDays');
      if (p.billing.submitWithinDays !== null && !(Number.isInteger(p.billing.submitWithinDays) && p.billing.submitWithinDays >= 1 && p.billing.submitWithinDays <= 365)) {
        e.submitWithinDays = t('agencies:errors.submitWithinDays');
      }
      if (!portal) {
        if (!p.billing.prefix.trim()) e.prefix = t('agencies:errors.prefix');
        if (!(Number.isInteger(p.billing.nextNumber) && p.billing.nextNumber >= 1)) e.nextNumber = t('agencies:errors.nextNumber');
      }
      break;
  }
  return e;
}

/** The first page with an error (S-09 Save opens it), or null. */
export function firstInvalidSection(p: RateProfile, portal: boolean): AgencySection | null {
  return AGENCY_SECTIONS.find((s) => Object.keys(validateSection(s, p, portal)).length > 0) ?? null;
}
