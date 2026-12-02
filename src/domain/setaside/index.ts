import { divHalfUp, formatPercent, formatUsd, percentBp } from '../money';
import type { Period } from '../periods/periods';
import { addDays } from '../time';
import type { Cents, LocalDate } from '../types';

/** The user's two set-aside percents; null = left blank (not shown). */
export type SetAsidePercents = { taxesPercent: number | null; retirementPercent: number | null };

export type SetAsideResult = {
  receivedCents: Cents;
  taxesCents: Cents | null;
  retirementCents: Cents | null;
  /** Sum of the rounded items. */
  totalCents: Cents;
};

/** §3.10: each item = round half-up(received × %), total = sum of the items. Arithmetic only, not tax advice. */
export function setAside(receivedCents: Cents, p: SetAsidePercents): SetAsideResult {
  const item = (pct: number | null) => (pct === null ? null : divHalfUp(receivedCents * percentBp(pct), 10000));
  const taxesCents = item(p.taxesPercent);
  const retirementCents = item(p.retirementPercent);
  return { receivedCents, taxesCents, retirementCents, totalCents: (taxesCents ?? 0) + (retirementCents ?? 0) };
}

export type ReceivedPayment = { receivedOn: LocalDate; amountCents: Cents; /** W-2 pay never counts (§3.10). */ source: 'agency' | 'w2' };

/** 1099 Payments received in [start, end] (inclusive). */
export function receivedInPeriod(payments: readonly ReceivedPayment[], period: Period): Cents {
  return payments
    .filter((p) => p.source === 'agency' && p.receivedOn >= period.start && p.receivedOn <= period.end)
    .reduce((s, p) => s + p.amountCents, 0);
}

export type SetAsideRange = 'last_30_days' | 'this_month' | 'this_year';

/** S-17 period choices: Last 30 days = today and the 29 days before it. */
export function setAsidePeriod(range: SetAsideRange, today: LocalDate): Period {
  switch (range) {
    case 'last_30_days':
      return { start: addDays(today, -29), end: today };
    case 'this_month':
      return { start: `${today.slice(0, 7)}-01`, end: today };
    case 'this_year':
      return { start: `${today.slice(0, 4)}-01-01`, end: today };
  }
}

/** "Set aside $328.13 of $937.50 received (Taxes 25% · Retirement 10%)". */
export function describeSetAside(r: SetAsideResult, p: SetAsidePercents): string {
  const parts = [
    p.taxesPercent === null ? null : `Taxes ${formatPercent(p.taxesPercent)}`,
    p.retirementPercent === null ? null : `Retirement ${formatPercent(p.retirementPercent)}`,
  ].filter((x): x is string => x !== null);
  const tail = parts.length ? ` (${parts.join(' · ')})` : '';
  return `Set aside ${formatUsd(r.totalCents)} of ${formatUsd(r.receivedCents)} received${tail}`;
}
