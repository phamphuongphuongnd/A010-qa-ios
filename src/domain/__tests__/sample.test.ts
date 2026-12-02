/** @jest-environment node */
// product.md §8.2 / §8.3 — every sample Job and invoice to the cent (clock Wed Dec 2, 2026 10:00 AM).
import {
  billJob,
  describeSetAside,
  dueDate,
  invoiceNumber,
  invoiceStatus,
  outstandingCents,
  payW2,
  periodFor,
  receivedInPeriod,
  reconStatus,
  setAside,
  setAsidePeriod,
  suggestCuts,
  daysOverdue,
} from '..';
import {
  SAMPLE_AGENCIES,
  SAMPLE_HISTORY_JOBS,
  SAMPLE_HOLIDAYS,
  SAMPLE_INVOICES,
  SAMPLE_JOBS,
  SAMPLE_PROFILES,
  SAMPLE_SET_ASIDE,
  SAMPLE_TODAY,
  SAMPLE_W2,
  SAMPLE_W2_SHIFTS,
  type SampleJob,
} from '../fixtures/sample';

const ctx = { holidays: SAMPLE_HOLIDAYS };
const ALL = [...SAMPLE_JOBS, ...SAMPLE_HISTORY_JOBS];
const byId = (id: string): SampleJob => {
  const j = ALL.find((x) => x.id === id);
  if (!j) throw new Error(id);
  return j;
};
const bill = (id: string) => {
  const j = byId(id);
  return billJob(j.input, SAMPLE_PROFILES[j.agency], ctx);
};
const amounts = (id: string) => bill(id).lines.map((l) => l.amountCents);

describe('§8.2 every Job total', () => {
  it.each(ALL.map((j) => [j.id, j.expectedCents] as const))('%s', (id, expected) => {
    const b = bill(id);
    if (expected === null) {
      expect(b.billable).toBe(false);
      expect(b.lines).toEqual([]);
      expect(b.totalCents).toBe(0);
    } else {
      expect(b.billable).toBe(true);
      expect(b.totalCents).toBe(expected);
      expect(b.totalCents).toBe(b.lines.reduce((s, l) => s + l.amountCents, 0));
    }
  });
});

describe('§8.2 line by line', () => {
  it('L1: 70 → 75 min → 2-hour minimum × $60; 12 mi under the 20 free → no mileage line', () => {
    const b = bill('L1');
    expect(b.billableMinutes).toBe(120);
    expect(b.lines).toEqual([{ group: 'service', minutes: 120, rateCents: 6000, amountCents: 12000, tags: ['minimum'] }]);
  });
  it('L2: team rate replaces the Legal rate; 14 paid mi; reimbursed parking', () => {
    const b = bill('L2');
    expect(b.lines).toEqual([
      { group: 'service', minutes: 210, rateCents: 5000, amountCents: 17500, tags: ['rounded', 'team'] },
      { group: 'travel', milesTenths: 140, rateCents: 70, amountCents: 980, tags: ['mileage'] },
      { group: 'expense', expenseKind: 'parking', amountCents: 1200, tags: [] },
    ]);
  });
  it('L3: Saturday → weekend +$10/h', () => {
    const b = bill('L3');
    expect(b.lines).toEqual([{ group: 'service', minutes: 120, rateCents: 6500, amountCents: 13000, tags: ['weekend_holiday'] }]);
    expect(b.surcharges).toEqual([{ kind: 'weekend_holiday', source: 'auto' }]);
  });
  it('L4: starts 6:30 PM → after-hours whole job; 6 paid mi', () => {
    expect(amounts('L4')).toEqual([14000, 420]);
    expect(bill('L4').lines[0]).toMatchObject({ minutes: 120, rateCents: 7000, tags: ['minimum', 'after_hours'] });
  });
  it('L5: 18 h notice → 100% of 2.0 h, no travel on late cancel', () => {
    expect(bill('L5').lines).toEqual([{ group: 'service', minutes: 120, rateCents: 6000, amountCents: 12000, tags: ['late_cancel'] }]);
  });
  it('L7: no-show 100% × max(1 h, 2 h) + 10 paid mi', () => {
    const b = bill('L7');
    expect(b.lines[0]).toEqual({ group: 'service', minutes: 120, rateCents: 6000, amountCents: 12000, tags: ['no_show', 'minimum'] });
    expect(b.lines[1]).toMatchObject({ milesTenths: 100, amountCents: 700 });
  });
  it('L8: Thanksgiving → holiday +$10/h; 20 mi = free miles → no mileage', () => {
    const b = bill('L8');
    expect(b.lines).toEqual([{ group: 'service', minutes: 120, rateCents: 7000, amountCents: 14000, tags: ['minimum', 'weekend_holiday'] }]);
  });
  it('M1: 160 → 180 min × $85 + $15.40 + 20 min × $42.50/h = $14.17; parking not reimbursed', () => {
    const b = bill('M1');
    expect(amounts('M1')).toEqual([25500, 1540, 1417]);
    expect(b.lines[2]).toMatchObject({ group: 'travel', minutes: 20, rateCents: 4250, tags: ['travel_time'] });
    expect(b.lines.some((l) => l.group === 'expense')).toBe(false);
  });
  it('M2: team $75; travel time on the team rate ($37.50/h)', () => {
    expect(amounts('M2')).toEqual([15000, 1540, 1250]);
    expect(bill('M2').lines[2].rateCents).toBe(3750);
  });
  it('M3: only hours in window — 2.0 h plain + 1.5 h in window (75 actual + 15 rounding at the end) × $106.25', () => {
    const b = bill('M3');
    expect(b.lines[0]).toEqual({ group: 'service', minutes: 120, rateCents: 8500, amountCents: 17000, tags: [] });
    expect(b.lines[1]).toEqual({ group: 'service', minutes: 90, rateCents: 10625, amountCents: 15938, tags: ['rounded', 'after_hours'] });
    expect(amounts('M3')).toEqual([17000, 15938, 1540, 1417]);
    expect(b.billableMinutes).toBe(210);
  });
  it('M4: 47 h notice < 72 h → 100% × 3.0 h × $85', () => {
    expect(amounts('M4')).toEqual([25500]);
  });
  it('M5 / B1 / B2 / B3 / B4', () => {
    expect(amounts('M5')).toEqual([17000, 1540, 1417]);
    expect(bill('B1').lines[0]).toMatchObject({ minutes: 90, rateCents: 4500 });
    expect(bill('B2').lines[0]).toMatchObject({ minutes: 60, rateCents: 4500, tags: ['rounded'] });
    expect(bill('B3').lines[0]).toMatchObject({ minutes: 120, rateCents: 4800 });
    expect(bill('B4').lines[0]).toMatchObject({ minutes: 120, rateCents: 4500, tags: ['late_cancel'] });
  });
  it('W1–W3: 4 h × $32.00 = $128.00 each', () => {
    for (const s of SAMPLE_W2_SHIFTS) expect(payW2(s.start, s.end, SAMPLE_W2.wageCents)).toBe(s.expectedCents);
  });
});

const invoiceTotal = (jobIds: string[]) => jobIds.reduce((s, id) => s + bill(id).totalCents, 0);

describe('§8.3 invoices', () => {
  it.each(SAMPLE_INVOICES.map((i) => [i.key, i] as const))('%s total and status on Dec 2', (_k, inv) => {
    const total = invoiceTotal(inv.jobIds);
    expect(total).toBe(inv.expectedTotalCents);
    const profile = SAMPLE_PROFILES[inv.agency];
    const period = periodFor(byId(inv.jobIds[0]).input.bookedStart.slice(0, 10), profile.billing.cycle);
    for (const id of inv.jobIds) expect(periodFor(byId(id).input.bookedStart.slice(0, 10), profile.billing.cycle)).toEqual(period);
    const state = {
      periodEnd: period.end,
      sentOn: inv.sentOn,
      dueOn: inv.sentOn ? dueDate(inv.sentOn, profile.billing.netDays) : null,
      totalCents: total,
      paidCents: inv.payments.reduce((s, p) => s + p.amountCents, 0),
      closedShort: false,
    };
    const status = SAMPLE_AGENCIES[inv.agency].portal ? reconStatus(state, SAMPLE_TODAY) : invoiceStatus(state, SAMPLE_TODAY);
    expect(status).toBe(inv.expectedStatus);
  });

  it('periods: Lakeside Nov 16–29, Metro Nov / Dec, Bridge Nov 1–15 / 16–30', () => {
    expect(periodFor('2026-11-17', SAMPLE_PROFILES.lakeside.billing.cycle)).toEqual({ start: '2026-11-16', end: '2026-11-29' });
    expect(periodFor('2026-11-03', SAMPLE_PROFILES.lakeside.billing.cycle)).toEqual({ start: '2026-11-02', end: '2026-11-15' });
    expect(periodFor('2026-11-24', SAMPLE_PROFILES.metro.billing.cycle)).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(periodFor('2026-12-01', SAMPLE_PROFILES.metro.billing.cycle)).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(periodFor('2026-11-09', SAMPLE_PROFILES.bridge.billing.cycle)).toEqual({ start: '2026-11-01', end: '2026-11-15' });
    expect(periodFor('2026-11-30', SAMPLE_PROFILES.bridge.billing.cycle)).toEqual({ start: '2026-11-16', end: '2026-11-30' });
  });

  it('LKS-100: due Dec 16, $120.00 outstanding, shortfall matches the Nov 9 No-show first', () => {
    expect(dueDate('2026-11-16', 30)).toBe('2026-12-16');
    const lines = SAMPLE_INVOICES[0].jobIds.flatMap((id) => bill(id).lines.map((l) => ({ key: id, amountCents: l.amountCents, tags: l.tags })));
    const shortfall = outstandingCents({ totalCents: 84750, paidCents: 72750, closedShort: false });
    expect(shortfall).toBe(12000);
    const cuts = suggestCuts(lines, shortfall);
    expect(cuts[0]).toEqual({ key: 'H-L3', amountCents: 12000, reason: 'matches_shortfall' });
    expect(byId('H-L3').input.bookedStart).toBe('2026-11-09T10:00');
    expect(byId('H-L3').input.outcome.kind).toBe('no_show');
  });

  it('MLLS-6: due Nov 16 → 16 days overdue', () => {
    expect(dueDate('2026-11-01', 15)).toBe('2026-11-16');
    expect(daysOverdue('2026-11-16', SAMPLE_TODAY)).toBe(16);
  });

  it('numbers: next Lakeside invoice is LKS-101, Metro MLLS-7', () => {
    expect(invoiceNumber(SAMPLE_PROFILES.lakeside.billing.prefix, SAMPLE_PROFILES.lakeside.billing.nextNumber)).toBe('LKS-101');
    expect(invoiceNumber(SAMPLE_PROFILES.metro.billing.prefix, SAMPLE_PROFILES.metro.billing.nextNumber)).toBe('MLLS-7');
  });

  it('Today: Outstanding $1,056.00 (sent / submitted only)', () => {
    const sent = SAMPLE_INVOICES.filter((i) => i.sentOn !== null);
    const outstanding = sent.reduce(
      (s, i) => s + outstandingCents({ totalCents: invoiceTotal(i.jobIds), paidCents: i.payments.reduce((a, p) => a + p.amountCents, 0), closedShort: false }),
      0,
    );
    expect(outstanding).toBe(105600);
  });
});

describe('§8.3 set-aside and reports', () => {
  const payments = SAMPLE_INVOICES.flatMap((i) => i.payments.map((p) => ({ receivedOn: p.receivedOn, amountCents: p.amountCents, source: 'agency' as const })));

  it('last 30 days: received $937.50 → Taxes $234.38 · Retirement $93.75 · Total $328.13', () => {
    const received = receivedInPeriod(
      [...payments, { receivedOn: '2026-11-27', amountCents: 12800, source: 'w2' }],
      setAsidePeriod('last_30_days', SAMPLE_TODAY),
    );
    expect(received).toBe(93750);
    const r = setAside(received, SAMPLE_SET_ASIDE);
    expect(r).toEqual({ receivedCents: 93750, taxesCents: 23438, retirementCents: 9375, totalCents: 32813 });
    expect(describeSetAside(r, SAMPLE_SET_ASIDE)).toBe('Set aside $328.13 of $937.50 received (Taxes 25% · Retirement 10%)');
  });

  it('November by job date: Lakeside $1,825.50 · Metro $1,076.42 · Bridge $508.50 → $3,410.42; W-2 $384.00; 206 mi', () => {
    const nov = ALL.filter((j) => j.input.bookedStart.startsWith('2026-11'));
    const sum = (a: string) => nov.filter((j) => j.agency === a).reduce((s, j) => s + bill(j.id).totalCents, 0);
    expect([sum('lakeside'), sum('metro'), sum('bridge')]).toEqual([182550, 107642, 50850]);
    expect(sum('lakeside') + sum('metro') + sum('bridge')).toBe(341042);
    expect(SAMPLE_W2_SHIFTS.reduce((s, w) => s + payW2(w.start, w.end, SAMPLE_W2.wageCents), 0)).toBe(38400);
    const miles = (a: string) => nov.filter((j) => j.agency === a).reduce((s, j) => s + j.input.milesTenths, 0);
    expect([miles('lakeside'), miles('metro')]).toEqual([1400, 660]);
    const cancels = nov.filter((j) => j.input.outcome.kind === 'cancelled');
    expect(cancels.length).toBe(4);
    expect(cancels.filter((j) => bill(j.id).billable).length).toBe(3);
    expect(nov.filter((j) => j.input.outcome.kind === 'no_show').length).toBe(2);
  });
});
