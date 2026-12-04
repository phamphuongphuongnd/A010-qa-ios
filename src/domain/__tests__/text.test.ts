/** @jest-environment node */
// English copy produced by the domain: S-09 "Rules in plain English", S-06 "How this was billed", S-12 "Explanation of
// charges", S-05 live preview.
import { billJob, describeProfile, explainJob, formatDuration, formatHours, formatTimeRange, formatUsd, outcomePreview, profileSummaryLine } from '..';
import { SAMPLE_AGENCIES, SAMPLE_HISTORY_JOBS, SAMPLE_HOLIDAYS, SAMPLE_JOBS, SAMPLE_PROFILES } from '../fixtures/sample';

const ctx = { holidays: SAMPLE_HOLIDAYS };
const sample = (id: string) => {
  const j = [...SAMPLE_JOBS, ...SAMPLE_HISTORY_JOBS].find((x) => x.id === id);
  if (!j) throw new Error(id);
  const profile = SAMPLE_PROFILES[j.agency];
  const billing = billJob(j.input, profile, ctx);
  return { job: j.input, profile, billing, agencyName: SAMPLE_AGENCIES[j.agency].shortName };
};
const explain = (id: string) => {
  const s = sample(id);
  return explainJob(s.job, s.profile, s.billing, { agencyName: s.agencyName });
};
const texts = (id: string) => explain(id).rows.map((r) => r.text);

describe('formatting', () => {
  it('durations, hours, money, time ranges', () => {
    expect(formatDuration(70)).toBe('1 h 10 min');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatHours(120)).toBe('2.0 h');
    expect(formatHours(90)).toBe('1.5 h');
    expect(formatHours(75)).toBe('1.25 h');
    expect(formatUsd(107642)).toBe('$1,076.42');
    expect(formatUsd(0)).toBe('$0.00');
    expect(formatTimeRange('2026-11-17T09:00', '2026-11-17T10:10')).toBe('9:00–10:10 AM');
    expect(formatTimeRange('2026-11-17T11:30', '2026-11-17T13:10')).toBe('11:30 AM–1:10 PM');
    expect(formatTimeRange('2026-11-17T22:00', '2026-11-17T02:00')).toBe('10:00 PM–2:00 AM (+1 day)');
  });
});

describe('describeProfile (S-09)', () => {
  it('Lakeside matches product.md word for word', () => {
    expect(describeProfile(SAMPLE_PROFILES.lakeside)).toBe(
      '$55/h · Medical $60 · Legal $70 · Team $50/h · 2-hour minimum, rounded up to 15 min · After-hours 6 PM–7 AM +$10/h · ' +
        'Weekend/holiday +$10/h · Short notice (under 24 h) +$15/h · Cancel: 48 h+ free, 24–48 h 50%, under 24 h 100% · ' +
        'No-show 100% · Mileage $0.70/mi over 20 mi round trip · Invoice every 2 weeks, Net 30',
    );
  });
  it('Metro: percent surcharges, only-hours window, travel time, monthly', () => {
    expect(describeProfile(SAMPLE_PROFILES.metro)).toBe(
      '$75/h · Legal $85 · Team $75/h · 2-hour minimum, rounded up to 30 min · After-hours 6 PM–8 AM +25% (only hours in window) · ' +
        'Weekend/holiday +25% · Cancel: 72 h+ free, under 72 h 100% · No-show 100% · Mileage $0.70/mi · ' +
        'Travel time 50% of rate after 1 h · Invoice monthly, Net 15',
    );
  });
  it('Bridge (portal): 1-hour minimum, twice a month', () => {
    expect(describeProfile(SAMPLE_PROFILES.bridge, { portal: true })).toBe(
      '$48/h · Educational $45 · 1-hour minimum, rounded up to 15 min · Cancel: 24 h+ free, under 24 h 100% · No-show 100% · ' +
        'Agency portal, twice a month, Net 30',
    );
  });
  it('S-08 one-line summary', () => {
    expect(profileSummaryLine(SAMPLE_PROFILES.lakeside)).toBe('$55/h · 2 h min · Every 2 weeks, Net 30');
    expect(profileSummaryLine({ ...SAMPLE_PROFILES.bridge, minimumMinutes: 90 })).toBe('$48/h · 1.5 h min · Twice a month, Net 30');
  });
});

describe('pay schedule and submit deadline wording', () => {
  const billing = (b: object) => ({ ...SAMPLE_PROFILES.lakeside, billing: { ...SAMPLE_PROFILES.lakeside.billing, ...b } });
  it('summary line and sentence follow the schedule instead of "Net 30"', () => {
    expect(profileSummaryLine(billing({ paySchedule: { kind: 'twice_monthly' } }))).toBe('$55/h · 2 h min · Every 2 weeks, 15th & last day');
    expect(profileSummaryLine(billing({ paySchedule: { kind: 'weekly', weekday: 5 } }))).toBe('$55/h · 2 h min · Every 2 weeks, Weekly, Fri');
    expect(describeProfile(billing({ paySchedule: { kind: 'twice_monthly' } }))).toMatch(/ · Invoice every 2 weeks, paid on the 15th and last day of the month$/);
    expect(describeProfile(billing({ paySchedule: { kind: 'weekly', weekday: 5 } }), { portal: true })).toMatch(/ · Agency portal, every 2 weeks, paid on Fridays$/);
  });
  it('mentions the submit deadline only when there is one', () => {
    expect(describeProfile(SAMPLE_PROFILES.lakeside)).not.toContain('Submit within');
    expect(describeProfile(billing({ submitWithinDays: 30 }))).toMatch(/Net 30 · Submit within 30 days of the job$/);
  });
});

describe('explainJob (S-06 / S-12)', () => {
  it('L1: worked → rounded → raised; rate; mileage under the free miles', () => {
    expect(texts('L1')).toEqual([
      'Worked 1 h 10 min (9:00–10:10 AM)',
      'Rounded up to 1 h 15 min (15-min increment)',
      'Raised to 2.0 h (2-hour minimum)',
      'Medical rate $60.00/h',
      '2.0 h × $60.00 = $120.00',
      'Mileage: 12 mi round trip, first 20 mi unpaid → $0.00',
      'Total',
    ]);
    expect(explain('L1').rows.at(-1)).toEqual({ kind: 'total', text: 'Total', amountCents: 12000 });
    expect(explain('L1').sentence).toBe('Nov 17 — worked 1 h 10 min; Lakeside bills a 2-hour minimum.');
  });
  it('L2: team rate, paid mileage, reimbursed parking', () => {
    expect(texts('L2')).toEqual([
      'Worked 3 h 20 min (1:00–4:20 PM)',
      'Rounded up to 3 h 30 min (15-min increment)',
      'Team rate $50.00/h',
      '3.5 h × $50.00 = $175.00',
      'Mileage: 34 mi round trip, first 20 mi unpaid → 14 mi × $0.70 = $9.80',
      'Parking (reimbursed) $12.00',
      'Total',
    ]);
    expect(explain('L2').sentence).toBe('Nov 18 — worked 3 h 20 min, rounded up to 3 h 30 min (15-min increment).');
  });
  it('L4: after-hours row', () => {
    expect(texts('L4')).toContain('After-hours +$10.00/h');
    expect(texts('L4')).toContain('2.0 h × $70.00 = $140.00');
    expect(explain('L4').sentence).toBe('Nov 24 — worked 1 h 35 min; Lakeside bills a 2-hour minimum; after-hours +$10.00/h.');
  });
  it('L5: late cancellation', () => {
    expect(texts('L5')).toEqual([
      'Cancelled with 18 h notice (under 24 h → 100%)',
      'Booked 2 h (9:00–11:00 AM)',
      'Medical rate $60.00/h',
      '2.0 h × $60.00 = $120.00',
      'Total',
    ]);
    expect(explain('L5').sentence).toBe('Nov 25 — cancelled with 18 h notice; under 24 h is billed at 100% of booked hours.');
    const s = sample('L5');
    expect(outcomePreview(s.job, s.profile, s.billing)).toEqual([
      'Notice: 18 h · under 24 h → 100% of booked hours',
      'Billable: 2.0 h × $60.00 = $120.00',
    ]);
  });
  it('L6: not billable', () => {
    expect(texts('L6')).toEqual(['Cancelled with 48 h notice (48 h or more → 0%)', 'Not billable (48 h or more notice)', 'Total']);
    expect(explain('L6').sentence).toBeNull();
    const s = sample('L6');
    expect(outcomePreview(s.job, s.profile, s.billing)).toEqual([
      'Notice: 48 h · 48 h or more → 0% of booked hours',
      'Not billable (48 h or more notice)',
    ]);
  });
  it('L7: no-show with mileage over the free miles', () => {
    expect(texts('L7')).toEqual([
      'No-show: billed at 100% of booked hours',
      'Booked 1 h (2:00–3:00 PM)',
      'Raised to 2.0 h (2-hour minimum)',
      'Medical rate $60.00/h',
      '2.0 h × $60.00 = $120.00',
      'Mileage: 30 mi round trip, first 20 mi unpaid → 10 mi × $0.70 = $7.00',
      'Total',
    ]);
    expect(explain('L7').sentence).toBe('Nov 23 — no-show; billed 100% of booked hours plus mileage over 20 mi.');
    const s = sample('L7');
    expect(outcomePreview(s.job, s.profile, s.billing)).toEqual(['No-show: 100% of 2.0 h = $120.00 + mileage $7.00']);
  });
  it('L8: holiday', () => {
    expect(texts('L8')).toContain('Weekend/holiday +$10.00/h');
    expect(explain('L8').sentence).toBe('Nov 26 — worked 1 h 45 min; Lakeside bills a 2-hour minimum; weekend/holiday +$10.00/h.');
  });
  it('M1: travel time and a non-reimbursed expense', () => {
    expect(texts('M1')).toEqual([
      'Worked 2 h 40 min (9:00–11:40 AM)',
      'Rounded up to 3 h (30-min increment)',
      'Legal rate $85.00/h',
      '3.0 h × $85.00 = $255.00',
      'Mileage: 22 mi round trip × $0.70 = $15.40',
      'Travel time: 1 h 20 min, first 1 h unpaid → 20 min × $42.50/h = $14.17',
      'Parking (not reimbursed) $18.00 — reports only',
      'Total',
    ]);
    const parking = explain('M1').rows.find((r) => r.text.startsWith('Parking'));
    expect(parking?.amountCents).toBeUndefined();
  });
  it('M3: two service lines, after-hours for the window', () => {
    expect(texts('M3')).toEqual([
      'Worked 3 h 15 min (4:00–7:15 PM)',
      'Rounded up to 3 h 30 min (30-min increment)',
      'Legal rate $85.00/h',
      'After-hours +25% for hours 6 PM–8 AM',
      '2.0 h × $85.00 = $170.00',
      '1.5 h after-hours × $106.25 = $159.38',
      'Mileage: 22 mi round trip × $0.70 = $15.40',
      'Travel time: 1 h 20 min, first 1 h unpaid → 20 min × $42.50/h = $14.17',
      'Total',
    ]);
    expect(explain('M3').sentence).toBe(
      'Nov 19 — worked 3 h 15 min, rounded up to 3 h 30 min (30-min increment); after-hours +25% for 1 h 30 min in the 6 PM–8 AM window.',
    );
  });
  it('a plain Job needs no explanation sentence (B3)', () => {
    expect(explain('B3').sentence).toBeNull();
  });
  it('a surcharge set by the user is marked', () => {
    const job = { ...sample('L3').job, surchargeOverrides: { short_notice: 'on' as const } };
    const billing = billJob(job, SAMPLE_PROFILES.lakeside, ctx);
    const e = explainJob(job, SAMPLE_PROFILES.lakeside, billing, { agencyName: 'Lakeside' });
    expect(e.rows.map((r) => r.text)).toContain('Short notice +$15.00/h (set by you)');
    expect(billing.totalCents).toBe(2 * (5500 + 1000 + 1500));
  });
  it('partial cancellation tier shows the percent step', () => {
    const job = { ...sample('L5').job, outcome: { kind: 'cancelled' as const, noticeAt: '2026-11-23T21:00' } };
    const billing = billJob(job, SAMPLE_PROFILES.lakeside, ctx);
    const e = explainJob(job, SAMPLE_PROFILES.lakeside, billing, { agencyName: 'Lakeside' });
    expect(e.rows.map((r) => r.text).slice(0, 3)).toEqual([
      'Cancelled with 36 h notice (24–48 h → 50%)',
      'Booked 2 h (9:00–11:00 AM)',
      '50% of 2.0 h = 1.0 h',
    ]);
    expect(e.sentence).toBe('Nov 25 — cancelled with 36 h notice; 24–48 h is billed at 50% of booked hours.');
  });
});
