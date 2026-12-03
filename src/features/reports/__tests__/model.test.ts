import { makeTestDb } from '@/db/testing/testDb';
import { sampleDeps, TODAY } from '@/features/testing/sampleDb';

import { buildReport, reportPeriod } from '../model';

const NOV = { start: '2026-11-01', end: '2026-11-30' };

it('presets', () => {
  expect(reportPeriod('this_month', TODAY)).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  expect(reportPeriod('last_month', TODAY)).toEqual(NOV);
  expect(reportPeriod('last_month', '2027-01-05')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  expect(reportPeriod('this_year', TODAY)).toEqual({ start: '2026-01-01', end: '2026-12-31' });
  expect(reportPeriod('custom', TODAY, { start: '2026-11-10', end: '2026-11-01' })).toEqual({ start: '2026-01-01', end: TODAY });
});

describe('§8.3 November report (sample)', () => {
  const { db } = sampleDeps();

  it('by job date: cards, agencies, miles, expenses, cancellations', () => {
    const r = buildReport(db, NOV, 'job');
    expect(r).toMatchObject({
      hasAny: true,
      billedCents: 341042,
      receivedCents: 93750,
      outstandingCents: 41850,
      notSentCents: 205442,
      shortPaidCents: 0,
      w2Cents: 38400,
      w2Jobs: 3,
      w2Minutes: 720,
      year: 2026,
    });
    expect(r.agencies.map((a) => [a.name, a.jobs, a.minutes / 60, a.billedCents, a.receivedCents])).toEqual([
      ['Lakeside Interpreting', 14, 30, 182550, 72750],
      ['Metro Legal Language Services', 4, 11.5, 107642, 0],
      ['Bridge Access Network', 6, 11, 50850, 21000],
    ]);
    expect(r.miles).toEqual({
      totalTenths: 2060,
      byAgency: [
        { name: 'Lakeside', tenths: 1400 },
        { name: 'Metro', tenths: 660 },
      ],
      paidTenths: 960,
      mileageCents: 6720,
    });
    expect(r.expenses.reimbursed).toEqual([{ kind: 'parking', label: 'Parking', cents: 1200 }]);
    expect(r.expenses.notReimbursed).toEqual([{ kind: 'parking', label: 'Parking', cents: 1800 }]);
    expect(r.cancellations).toEqual({ cancelled: 4, billable: 3, notBillable: 1, noShows: 2 });
    expect(r.months[10]).toEqual({ month: '2026-11', c1099: 341042, w2: 38400 });
    expect(r.months[9].c1099).toBe(63750);
  });

  it('by payment date: received in November = $937.50, bars by payment month', () => {
    const r = buildReport(db, NOV, 'payment');
    expect(r.receivedCents).toBe(93750);
    expect(r.billedCents).toBe(341042);
    expect(r.months[10].c1099).toBe(93750);
    expect(r.months[9].c1099).toBe(0);
  });

  it('empty database → hasAny false', () => {
    expect(buildReport(makeTestDb(), NOV, 'job').hasAny).toBe(false);
  });
});
