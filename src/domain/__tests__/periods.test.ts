/** @jest-environment node */
// product.md §3.8 periods / numbering, §3.9 statuses and Possible cuts, §3.10 set-aside.
import {
  dayOfWeek,
  defaultRateProfile,
  dueDate,
  invoiceNumber,
  invoiceStatus,
  mondayOf,
  nextPeriod,
  outstandingCents,
  periodFor,
  reconStatus,
  setAside,
  setAsidePeriod,
  suggestCuts,
  usFederalHolidays,
  describeSetAside,
  formatPeriod,
} from '..';
import type { InvoiceState } from '..';

describe('periodFor', () => {
  it('per job → the Job day', () => {
    expect(periodFor('2026-11-17', { kind: 'per_job' })).toEqual({ start: '2026-11-17', end: '2026-11-17' });
  });
  it('weekly from the chosen weekday', () => {
    expect(periodFor('2026-11-17', { kind: 'weekly', weekStartsOn: 1 })).toEqual({ start: '2026-11-16', end: '2026-11-22' });
    expect(periodFor('2026-11-16', { kind: 'weekly', weekStartsOn: 1 })).toEqual({ start: '2026-11-16', end: '2026-11-22' });
    expect(periodFor('2026-11-22', { kind: 'weekly', weekStartsOn: 1 })).toEqual({ start: '2026-11-16', end: '2026-11-22' });
    expect(periodFor('2026-11-17', { kind: 'weekly', weekStartsOn: 0 })).toEqual({ start: '2026-11-15', end: '2026-11-21' });
  });
  it('every 2 weeks anchored Mon Nov 2, 2026 → Nov 16–29; also before the anchor', () => {
    const c = { kind: 'biweekly' as const, anchorDate: '2026-11-02' };
    expect(periodFor('2026-11-16', c)).toEqual({ start: '2026-11-16', end: '2026-11-29' });
    expect(periodFor('2026-11-29', c)).toEqual({ start: '2026-11-16', end: '2026-11-29' });
    expect(periodFor('2026-11-30', c)).toEqual({ start: '2026-11-30', end: '2026-12-13' });
    expect(periodFor('2026-11-01', c)).toEqual({ start: '2026-10-19', end: '2026-11-01' });
    expect(nextPeriod({ start: '2026-11-16', end: '2026-11-29' }, c)).toEqual({ start: '2026-11-30', end: '2026-12-13' });
  });
  it('twice a month 1–15 / 16–end, including February and leap years', () => {
    expect(periodFor('2026-11-15', { kind: 'semi_monthly' })).toEqual({ start: '2026-11-01', end: '2026-11-15' });
    expect(periodFor('2026-11-16', { kind: 'semi_monthly' })).toEqual({ start: '2026-11-16', end: '2026-11-30' });
    expect(periodFor('2027-02-20', { kind: 'semi_monthly' })).toEqual({ start: '2027-02-16', end: '2027-02-28' });
    expect(periodFor('2028-02-20', { kind: 'semi_monthly' })).toEqual({ start: '2028-02-16', end: '2028-02-29' });
  });
  it('monthly', () => {
    expect(periodFor('2026-12-31', { kind: 'monthly' })).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(nextPeriod({ start: '2026-12-01', end: '2026-12-31' }, { kind: 'monthly' })).toEqual({ start: '2027-01-01', end: '2027-01-31' });
  });
  it('rejects impossible dates', () => {
    expect(() => periodFor('2026-02-30', { kind: 'monthly' })).toThrow();
  });
  it('labels: "Nov 16–29, 2026", "Nov 30–Dec 13, 2026", across years', () => {
    expect(formatPeriod('2026-11-16', '2026-11-29')).toBe('Nov 16–29, 2026');
    expect(formatPeriod('2026-11-30', '2026-12-13')).toBe('Nov 30–Dec 13, 2026');
    expect(formatPeriod('2026-12-28', '2027-01-10')).toBe('Dec 28, 2026–Jan 10, 2027');
    expect(formatPeriod('2026-11-17', '2026-11-17')).toBe('Nov 17, 2026');
  });
});

describe('due date and numbering', () => {
  it('Due = issue + Net X', () => {
    expect(dueDate('2026-11-16', 30)).toBe('2026-12-16');
    expect(dueDate('2026-12-20', 15)).toBe('2027-01-04');
    expect(dueDate('2026-12-20', 15, { kind: 'net' })).toBe('2027-01-04');
  });
  it('twice a month (ASLIS): received 1st–15th → last day of the month, 16th–end → the 15th of the next', () => {
    const tm = { kind: 'twice_monthly' } as const;
    expect(dueDate('2026-11-01', 30, tm)).toBe('2026-11-30');
    expect(dueDate('2026-11-15', 30, tm)).toBe('2026-11-30');
    expect(dueDate('2026-11-16', 30, tm)).toBe('2026-12-15');
    expect(dueDate('2026-11-30', 30, tm)).toBe('2026-12-15');
    expect(dueDate('2026-12-31', 30, tm)).toBe('2027-01-15'); // year end
    expect(dueDate('2026-12-16', 30, tm)).toBe('2027-01-15');
    expect(dueDate('2026-12-10', 30, tm)).toBe('2026-12-31');
    expect(dueDate('2027-02-10', 30, tm)).toBe('2027-02-28'); // February
    expect(dueDate('2028-02-10', 30, tm)).toBe('2028-02-29'); // leap year
    expect(dueDate('2027-02-28', 30, tm)).toBe('2027-03-15');
  });
  it('weekly: the pay weekday of the week after the issue date (strictly after it)', () => {
    const fri = { kind: 'weekly', weekday: 5 } as const;
    expect(dayOfWeek('2026-12-04')).toBe(5);
    expect(dueDate('2026-12-04', 30, fri)).toBe('2026-12-11'); // issued on the pay weekday itself → next week
    expect(dueDate('2026-12-02', 30, fri)).toBe('2026-12-11'); // Wednesday → Friday of next week
    expect(dueDate('2026-11-30', 30, fri)).toBe('2026-12-11'); // Monday
    expect(dueDate('2026-12-06', 30, fri)).toBe('2026-12-11'); // Sunday still belongs to the week that began Monday Nov 30
    expect(dueDate('2026-12-07', 30, fri)).toBe('2026-12-18');
    expect(dueDate('2026-12-30', 30, fri)).toBe('2027-01-08'); // year end
    expect(dueDate('2026-12-04', 30, { kind: 'weekly', weekday: 1 })).toBe('2026-12-07'); // Monday of next week
    expect(dueDate('2026-12-04', 30, { kind: 'weekly', weekday: 0 })).toBe('2026-12-13'); // Sunday closes next week
  });
  it('LKS-101, revisions -R1, -R2', () => {
    expect(invoiceNumber('LKS-', 101)).toBe('LKS-101');
    expect(invoiceNumber('LKS-', 101, 1)).toBe('LKS-101-R1');
    expect(invoiceNumber('LKS-', 101, 2)).toBe('LKS-101-R2');
  });
});

describe('statuses (§3.9)', () => {
  const base: InvoiceState = { periodEnd: '2026-11-29', sentOn: null, dueOn: null, totalCents: 10000, paidCents: 0, closedShort: false };
  it('Draft until the period is over, then Ready to send (the day after the end)', () => {
    expect(invoiceStatus(base, '2026-11-29')).toBe('draft');
    expect(invoiceStatus(base, '2026-11-30')).toBe('ready_to_send');
  });
  it('Sent → Partially paid → Paid; Overdue the day after Due for Sent and Partially paid', () => {
    const sent = { ...base, sentOn: '2026-11-30', dueOn: '2026-12-30' };
    expect(invoiceStatus(sent, '2026-12-30')).toBe('sent');
    expect(invoiceStatus(sent, '2026-12-31')).toBe('overdue');
    expect(invoiceStatus({ ...sent, paidCents: 4000 }, '2026-12-01')).toBe('partially_paid');
    expect(invoiceStatus({ ...sent, paidCents: 4000 }, '2026-12-31')).toBe('overdue');
    expect(invoiceStatus({ ...sent, paidCents: 10000 }, '2027-02-01')).toBe('paid');
    expect(invoiceStatus({ ...sent, paidCents: 11500 }, '2026-12-01')).toBe('paid');
  });
  it('Closed short wins; outstanding drops to 0', () => {
    const s = { ...base, sentOn: '2026-11-30', dueOn: '2026-12-30', paidCents: 4000, closedShort: true };
    expect(invoiceStatus(s, '2027-01-15')).toBe('closed_short');
    expect(outstandingCents(s)).toBe(0);
    expect(outstandingCents({ ...s, closedShort: false })).toBe(6000);
    expect(outstandingCents({ totalCents: 100, paidCents: 150, closedShort: false })).toBe(0);
  });
  it('Reopened (sentOn back to null) keeps payments but is Draft again', () => {
    expect(invoiceStatus({ ...base, paidCents: 10000 }, '2026-11-20')).toBe('draft');
  });
  it('Reconciliation: Open → Ready to submit → Submitted → Paid', () => {
    expect(reconStatus(base, '2026-11-20')).toBe('open');
    expect(reconStatus(base, '2026-12-01')).toBe('ready_to_submit');
    const sub = { ...base, sentOn: '2026-12-01', dueOn: '2026-12-31' };
    expect(reconStatus(sub, '2026-12-02')).toBe('submitted');
    expect(reconStatus({ ...sub, paidCents: 3000 }, '2026-12-02')).toBe('partially_paid');
    expect(reconStatus({ ...sub, paidCents: 10000 }, '2026-12-02')).toBe('paid');
    expect(reconStatus(sub, '2027-01-01')).toBe('overdue');
  });
});

describe('Possible cuts (§3.9)', () => {
  const lines = [
    { key: 'a', amountCents: 12000, tags: [] as const },
    { key: 'b', amountCents: 21000, tags: [] as const },
    { key: 'c', amountCents: 12000, tags: ['no_show' as const] },
    { key: 'd', amountCents: 6000, tags: ['late_cancel' as const] },
    { key: 'e', amountCents: 12000, tags: ['minimum' as const] },
  ];
  it('exact matches first (disputed ones first among them), then other often-disputed lines', () => {
    expect(suggestCuts(lines, 12000)).toEqual([
      { key: 'c', amountCents: 12000, reason: 'matches_shortfall' },
      { key: 'e', amountCents: 12000, reason: 'matches_shortfall' },
      { key: 'a', amountCents: 12000, reason: 'matches_shortfall' },
      { key: 'd', amountCents: 6000, reason: 'often_disputed' },
    ]);
  });
  it('no exact match → only the often-disputed lines; nothing when paid in full', () => {
    expect(suggestCuts(lines, 5000).map((c) => c.key)).toEqual(['c', 'd', 'e']);
    expect(suggestCuts(lines, 0)).toEqual([]);
  });
});

describe('set-aside (§3.10)', () => {
  it('each item rounds half-up; blank percent = not shown', () => {
    expect(setAside(93750, { taxesPercent: 25, retirementPercent: null })).toEqual({
      receivedCents: 93750,
      taxesCents: 23438,
      retirementCents: null,
      totalCents: 23438,
    });
    expect(setAside(1001, { taxesPercent: 12.5, retirementPercent: 10 })).toEqual({
      receivedCents: 1001,
      taxesCents: 125, // 125.125
      retirementCents: 100, // 100.1
      totalCents: 225,
    });
    expect(describeSetAside(setAside(10000, { taxesPercent: null, retirementPercent: null }), { taxesPercent: null, retirementPercent: null })).toBe(
      'Set aside $0.00 of $100.00 received',
    );
  });
  it('periods: last 30 days includes today', () => {
    expect(setAsidePeriod('last_30_days', '2026-12-02')).toEqual({ start: '2026-11-03', end: '2026-12-02' });
    expect(setAsidePeriod('this_month', '2026-12-02')).toEqual({ start: '2026-12-01', end: '2026-12-02' });
    expect(setAsidePeriod('this_year', '2026-12-02')).toEqual({ start: '2026-01-01', end: '2026-12-02' });
  });
});

describe('defaults and holidays', () => {
  it('new agency profile (§5.1)', () => {
    const p = defaultRateProfile('Lakeside Interpreting', '2026-12-02');
    expect(p.baseRateCents).toBe(5000);
    expect(p.minimumMinutes).toBe(120);
    expect(p.cancellationTiers).toEqual([
      { minNoticeHours: 48, percent: 0 },
      { minNoticeHours: 0, percent: 100 },
    ]);
    expect(p.billing.cycle).toEqual({ kind: 'biweekly', anchorDate: '2026-11-30' });
    expect(p.billing.prefix).toBe('LAK-');
    expect(p.billing.nextNumber).toBe(1);
    expect(mondayOf('2026-11-30')).toBe('2026-11-30');
    expect(mondayOf('2026-12-06')).toBe('2026-11-30');
  });
  it('US federal holidays 2026: 11 days, Thanksgiving Nov 26', () => {
    const h = usFederalHolidays(2026);
    expect(h).toHaveLength(11);
    expect(h.map((x) => x.date)).toEqual([
      '2026-01-01',
      '2026-01-19',
      '2026-02-16',
      '2026-05-25',
      '2026-06-19',
      '2026-07-04',
      '2026-09-07',
      '2026-10-12',
      '2026-11-11',
      '2026-11-26',
      '2026-12-25',
    ]);
    expect(dayOfWeek('2026-11-26')).toBe(4);
  });
});
