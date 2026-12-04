/** @jest-environment node */
// product.md §3.1–§3.7 rules and the §3.11 boundaries.
import { billJob, divHalfUp, estimateJob, payW2, roundUpMinutes, spanMinutes, surchargeStates, tierForNotice } from '..';
import { SAMPLE_HOLIDAYS, SAMPLE_PROFILES, sampleJobInput } from '../fixtures/sample';
import type { JobInput, RateProfile } from '../types';

const ctx = { holidays: SAMPLE_HOLIDAYS };
const LAKE = SAMPLE_PROFILES.lakeside;
const METRO = SAMPLE_PROFILES.metro;
const with_ = (p: RateProfile, patch: Partial<RateProfile>): RateProfile => ({ ...p, ...patch });
const completed = (date: string, from: string, to: string, actual: [string, string], extra: Partial<JobInput> = {}): JobInput => ({
  ...sampleJobInput({ date, from, to, type: 'medical', outcome: { actual } }),
  ...extra,
});

describe('money', () => {
  it('round half-up at .5 (§3.11)', () => {
    expect(divHalfUp(5, 2)).toBe(3);
    expect(divHalfUp(15, 10)).toBe(2);
    expect(divHalfUp(14, 10)).toBe(1);
    expect(divHalfUp(-5, 2)).toBe(-3);
  });
  it('a line at exactly half a cent rounds up: 1 min × $0.30/h = 0.5¢ → 1¢', () => {
    const p = with_(LAKE, { baseRateCents: 30, typeRatesCents: {}, minimumMinutes: 0, roundingMinutes: 0, mileage: { ...LAKE.mileage, enabled: false } });
    const job = { ...completed('2026-11-17', '09:00', '09:01', ['09:00', '09:01']), type: 'community' as const };
    expect(billJob(job, p, ctx).totalCents).toBe(1);
  });
  it('M3 window line 1.5 h × $106.25 = $159.375 → $159.38', () => {
    const job = sampleJobInput({ date: '2026-11-19', from: '16:00', to: '19:00', type: 'legal', outcome: { actual: ['16:00', '19:15'] } });
    expect(billJob(job, METRO, ctx).lines[1].amountCents).toBe(15938);
  });
  it('mileage with a tenth-cent rate: 12.5 paid mi × $0.725 = $9.0625 → $9.06', () => {
    const p = with_(LAKE, { mileage: { enabled: true, perMileCents: 72.5, freeMiles: 0, entry: 'round_trip' } });
    const job = completed('2026-11-17', '09:00', '11:00', ['09:00', '11:00'], { milesTenths: 125 });
    expect(billJob(job, p, ctx).lines[1]).toMatchObject({ milesTenths: 125, amountCents: 906 });
  });
});

describe('§3.3 billable hours', () => {
  it('rounds up to the increment; increment 0 = no rounding (§3.11)', () => {
    expect(roundUpMinutes(70, 15)).toBe(75);
    expect(roundUpMinutes(75, 15)).toBe(75);
    expect(roundUpMinutes(70, 30)).toBe(90);
    expect(roundUpMinutes(61, 60)).toBe(120);
    expect(roundUpMinutes(70, 0)).toBe(70);
    const p = with_(LAKE, { roundingMinutes: 0, minimumMinutes: 60 });
    const b = billJob(completed('2026-11-17', '09:00', '10:00', ['09:00', '10:10']), p, ctx);
    expect(b.billableMinutes).toBe(70);
    expect(b.lines[0]).toMatchObject({ minutes: 70, amountCents: 7000, tags: [] });
  });
  it('ending early bills less than booked (ADR 0001)', () => {
    const b = billJob(completed('2026-11-17', '09:00', '13:00', ['09:00', '12:05']), LAKE, ctx);
    expect(b.billableMinutes).toBe(195);
    expect(b.totalCents).toBe(19500);
  });
  it('crosses midnight: 10:00 PM–1:20 AM = 200 min → 210 (+1 day), after-hours whole job', () => {
    expect(spanMinutes('2026-11-17T22:00', '2026-11-17T01:20')).toBe(200);
    expect(spanMinutes('2026-11-17T22:00', '2026-11-18T01:20')).toBe(200);
    const job = completed('2026-11-17', '22:00', '01:00', ['22:00', '01:20']);
    const b = billJob(job, LAKE, ctx);
    expect(b.billableMinutes).toBe(210);
    expect(b.lines[0]).toMatchObject({ rateCents: 7000, amountCents: 24500, tags: ['rounded', 'after_hours'] });
  });
  it('crossing midnight into a Saturday: weekend follows the START date', () => {
    const job = completed('2026-11-20', '22:00', '01:00', ['22:00', '01:00']); // Fri night
    expect(billJob(job, LAKE, ctx).surcharges.map((s) => s.kind)).toEqual(['after_hours']);
  });
  it('a Job longer than 16 hours is an error', () => {
    expect(() => spanMinutes('2026-11-17T06:00', '2026-11-17T22:01')).toThrow(RangeError);
    expect(spanMinutes('2026-11-17T06:00', '2026-11-17T22:00')).toBe(960);
    expect(() => billJob(completed('2026-11-17', '06:00', '23:00', ['06:00', '23:00']), LAKE, ctx)).toThrow(RangeError);
  });
});

describe('§3.2 hourly', () => {
  it('type override, else base; team rate replaces both', () => {
    const base = { ...completed('2026-11-17', '09:00', '11:00', ['09:00', '11:00']), type: 'vri' as const };
    expect(billJob(base, LAKE, ctx).lines[0].rateCents).toBe(5500);
    expect(billJob({ ...base, type: 'legal' }, LAKE, ctx).lines[0].rateCents).toBe(7000);
    expect(billJob({ ...base, type: 'legal', team: true }, LAKE, ctx).lines[0].rateCents).toBe(5000);
    // No team rate → team job keeps the type rate.
    expect(billJob({ ...base, type: 'legal', team: true }, with_(LAKE, { teamRateCents: null }), ctx).lines[0].rateCents).toBe(7000);
  });
  it('percents add (never compound), $/h add on top: 60 × (1 + 25% + 10%) + 10 + 15', () => {
    const p = with_(LAKE, {
      afterHours: { ...LAKE.afterHours, amount: { unit: 'percent', percent: 25 } },
      weekendHoliday: { enabled: true, amount: { unit: 'percent', percent: 10 } },
      shortNotice: { enabled: true, amount: { unit: 'per_hour', cents: 1500 }, underHours: 24 },
    });
    // Sat Nov 21, 7 PM, offered 2 h before.
    const job = completed('2026-11-21', '19:00', '21:00', ['19:00', '21:00'], { offeredAt: '2026-11-21T17:00' });
    const b = billJob(job, p, ctx);
    expect(b.lines[0].rateCents).toBe(8100 + 1500);
    expect(b.totalCents).toBe(2 * (8100 + 1500));
    expect(b.surcharges.map((s) => s.kind)).toEqual(['after_hours', 'weekend_holiday', 'short_notice']);
  });
});

describe('§3.4 surcharges', () => {
  it('weekend + holiday on the same day applies once (§3.11)', () => {
    const job = completed('2026-07-04', '10:00', '12:00', ['10:00', '12:00']); // Sat, Independence Day
    const b = billJob(job, LAKE, { holidays: new Set(['2026-07-04']) });
    expect(b.lines[0].rateCents).toBe(7000);
    expect(b.surcharges).toEqual([{ kind: 'weekend_holiday', source: 'auto' }]);
  });
  it('holiday comes from the holiday list (switched-off holiday = plain day)', () => {
    const job = completed('2026-11-26', '10:00', '12:00', ['10:00', '12:00']);
    expect(billJob(job, LAKE, { holidays: new Set() }).totalCents).toBe(12000);
    expect(billJob(job, LAKE, ctx).totalCents).toBe(14000);
  });
  it('short notice: offered at empty → not auto-on (§3.11); under the threshold → on; exactly at it → off', () => {
    const job = completed('2026-11-17', '09:00', '11:00', ['09:00', '11:00']);
    expect(billJob({ ...job, offeredAt: null }, LAKE, ctx).surcharges).toEqual([]);
    expect(billJob({ ...job, offeredAt: '2026-11-16T09:01' }, LAKE, ctx).surcharges).toEqual([{ kind: 'short_notice', source: 'auto' }]);
    expect(billJob({ ...job, offeredAt: '2026-11-16T09:00' }, LAKE, ctx).surcharges).toEqual([]);
    expect(billJob({ ...job, offeredAt: '2026-11-16T10:00' }, LAKE, ctx).totalCents).toBe(2 * 7500);
  });
  it('per-job override: Off beats Auto, On forces it, source = user', () => {
    const sat = completed('2026-11-21', '10:00', '12:00', ['10:00', '12:00']);
    const off = billJob({ ...sat, surchargeOverrides: { weekend_holiday: 'off' } }, LAKE, ctx);
    expect(off.surcharges).toEqual([]);
    expect(off.totalCents).toBe(12000);
    const on = billJob({ ...completed('2026-11-17', '09:00', '11:00', ['09:00', '11:00']), surchargeOverrides: { short_notice: 'on' } }, LAKE, ctx);
    expect(on.surcharges).toEqual([{ kind: 'short_notice', source: 'user' }]);
    expect(on.totalCents).toBe(2 * 7500);
  });
  it('chips: only enabled surcharges, with Auto value and override', () => {
    const job = { ...completed('2026-11-21', '10:00', '12:00', ['10:00', '12:00']), surchargeOverrides: { after_hours: 'on' as const } };
    expect(surchargeStates(job, LAKE, ctx)).toEqual([
      { kind: 'after_hours', auto: false, override: 'on', on: true, source: 'user' },
      { kind: 'weekend_holiday', auto: true, override: null, on: true, source: 'auto' },
      { kind: 'short_notice', auto: false, override: null, on: false, source: 'auto' },
    ]);
    expect(surchargeStates(job, SAMPLE_PROFILES.bridge, ctx)).toEqual([]);
  });
  it('override of a surcharge the agency does not use is ignored', () => {
    const job = { ...completed('2026-11-17', '09:00', '11:00', ['09:00', '11:00']), surchargeOverrides: { short_notice: 'on' as const } };
    expect(billJob(job, METRO, ctx).surcharges).toEqual([]);
  });
  it('whole job: only the START matters (5:00–7:00 PM is not after-hours, 6:00 PM start is)', () => {
    expect(billJob(completed('2026-11-17', '17:00', '19:00', ['17:00', '19:00']), LAKE, ctx).totalCents).toBe(12000);
    expect(billJob(completed('2026-11-17', '18:00', '19:00', ['18:00', '19:00']), LAKE, ctx).totalCents).toBe(14000);
    expect(billJob(completed('2026-11-17', '06:59', '08:59', ['06:59', '08:59']), LAKE, ctx).totalCents).toBe(14000);
    expect(billJob(completed('2026-11-17', '07:00', '09:00', ['07:00', '09:00']), LAKE, ctx).totalCents).toBe(12000);
  });
  it('only hours in window, Job starting outside the window (§3.11): split into 2 lines', () => {
    const job = sampleJobInput({ date: '2026-11-17', from: '17:00', to: '19:00', type: 'legal', outcome: 'on_time' });
    const b = billJob(job, METRO, ctx);
    expect(b.lines.map((l) => [l.minutes, l.rateCents, l.amountCents])).toEqual([
      [60, 8500, 8500],
      [60, 10625, 10625],
    ]);
  });
  it('only hours in window: Minimum minutes go to the END — inside the window when the Job ends in it', () => {
    // 5:30–6:10 PM: 40 → 60 → min 120 → billed span 5:30–7:30 PM: 30 plain + 90 in window.
    const job = sampleJobInput({ date: '2026-11-17', from: '17:30', to: '18:00', type: 'legal', outcome: { actual: ['17:30', '18:10'] } });
    const b = billJob(job, METRO, ctx);
    expect(b.lines.map((l) => [l.minutes, l.tags])).toEqual([
      [30, []],
      [90, ['minimum', 'after_hours']],
    ]);
  });
  it('only hours in window: extra minutes stay plain when the end is outside (7:00–7:40 AM → window 60 min, then plain)', () => {
    // Window ends 8 AM. 7:00–7:40 → 60 → min 120: 7:00–9:00 → 60 in window, 60 plain.
    const job = sampleJobInput({ date: '2026-11-17', from: '07:00', to: '07:40', type: 'legal', outcome: 'on_time' });
    const b = billJob(job, METRO, ctx);
    expect(b.lines.map((l) => [l.minutes, l.tags])).toEqual([
      [60, ['minimum']],
      [60, ['after_hours']],
    ]);
  });
  it('only hours in window: a Job fully inside is one line; a Job fully outside has no after-hours', () => {
    const inside = sampleJobInput({ date: '2026-11-17', from: '19:00', to: '21:00', type: 'legal', outcome: 'on_time' });
    expect(billJob(inside, METRO, ctx).lines.map((l) => [l.minutes, l.rateCents])).toEqual([[120, 10625]]);
    const outside = sampleJobInput({ date: '2026-11-17', from: '09:00', to: '11:00', type: 'legal', outcome: 'on_time' });
    expect(billJob(outside, METRO, ctx).surcharges).toEqual([]);
  });
  it('only hours in window set On by the user on a daytime Job → whole Job', () => {
    const job = { ...sampleJobInput({ date: '2026-11-17', from: '09:00', to: '11:00', type: 'legal', outcome: 'on_time' }), surchargeOverrides: { after_hours: 'on' as const } };
    expect(billJob(job, METRO, ctx).lines.map((l) => [l.minutes, l.rateCents])).toEqual([[120, 10625]]);
  });
  it('window from = to is empty (never auto-on)', () => {
    const p = with_(LAKE, { afterHours: { ...LAKE.afterHours, fromMinute: 600, toMinute: 600 } });
    expect(billJob(completed('2026-11-17', '10:00', '12:00', ['10:00', '12:00']), p, ctx).surcharges).toEqual([]);
  });
});

describe('§3.5 cancellations and no-show', () => {
  const cancelled = (noticeAt: string, p = LAKE) =>
    billJob(sampleJobInput({ date: '2026-11-25', from: '09:00', to: '11:00', type: 'medical', outcome: { cancelledAt: noticeAt } }), p, ctx);
  it('notice exactly 48 h → "48 h or more" 0% → not billable (§3.11)', () => {
    expect(cancelled('2026-11-23T09:00')).toEqual({ billable: false, billableMinutes: 0, lines: [], totalCents: 0, surcharges: [] });
  });
  it('47 h 59 min → 50%; exactly 24 h → 50% (§3.11); 23 h 59 min → 100%', () => {
    expect(cancelled('2026-11-23T09:01').totalCents).toBe(6000);
    expect(cancelled('2026-11-24T09:00').totalCents).toBe(6000);
    expect(cancelled('2026-11-24T09:01').totalCents).toBe(12000);
  });
  it('told after the start → last tier', () => {
    expect(cancelled('2026-11-25T09:30').totalCents).toBe(12000);
    expect(tierForNotice(LAKE.cancellationTiers, -30)).toEqual({ tier: { minNoticeHours: 0, percent: 100 }, index: 2 });
  });
  it('tiers in any order are read longest first', () => {
    expect(tierForNotice([...LAKE.cancellationTiers].reverse(), 30 * 60).tier.percent).toBe(50);
  });
  it('50% of max(booked, Minimum): 1 h booked, 2 h minimum → 1.0 h', () => {
    const job = sampleJobInput({ date: '2026-11-25', from: '09:00', to: '10:00', type: 'medical', outcome: { cancelledAt: '2026-11-24T00:00' } });
    const b = billJob(job, LAKE, ctx);
    expect(b.lines[0]).toEqual({ group: 'service', minutes: 60, rateCents: 6000, amountCents: 6000, tags: ['late_cancel', 'minimum'] });
  });
  it('cancellation surcharges use Booked time (Saturday booking → weekend rate)', () => {
    const job = sampleJobInput({ date: '2026-11-21', from: '10:00', to: '12:00', type: 'community', outcome: { cancelledAt: '2026-11-21T08:00' } });
    expect(billJob(job, LAKE, ctx).totalCents).toBe(13000);
  });
  it('late cancel: miles ignored unless "Pay travel on late cancellations"', () => {
    const job = sampleJobInput({ date: '2026-11-25', from: '09:00', to: '11:00', type: 'medical', outcome: { cancelledAt: '2026-11-24T15:00' }, miles: 30 });
    expect(billJob(job, LAKE, ctx).totalCents).toBe(12000);
    expect(billJob(job, with_(LAKE, { payTravelOnLateCancel: true }), ctx).totalCents).toBe(12700);
    // 0% tier never pays travel, even with the switch on.
    const free = { ...job, outcome: { kind: 'cancelled' as const, noticeAt: '2026-11-20T09:00' } };
    expect(billJob(free, with_(LAKE, { payTravelOnLateCancel: true }), ctx).billable).toBe(false);
  });
  it('no-show uses its own percent and always pays travel', () => {
    const job = sampleJobInput({ date: '2026-11-23', from: '14:00', to: '16:00', type: 'legal', outcome: 'no_show', miles: 22, travel: 90 });
    const b = billJob(job, with_(METRO, { noShowPercent: 50 }), ctx);
    expect(b.lines.map((l) => l.amountCents)).toEqual([8500, 1540, 2125]);
    expect(b.lines[0].tags).toEqual(['no_show']);
  });
});

describe('§3.6 travel and §3.7 expenses', () => {
  it('one-way miles are doubled before the free miles', () => {
    const p = with_(LAKE, { mileage: { ...LAKE.mileage, entry: 'one_way' } });
    const job = completed('2026-11-17', '09:00', '11:00', ['09:00', '11:00'], { milesTenths: 150 });
    expect(billJob(job, p, ctx).lines[1]).toMatchObject({ milesTenths: 100, amountCents: 700 });
  });
  it('mileage off → no line even with miles entered', () => {
    const job = completed('2026-11-17', '09:00', '11:00', ['09:00', '11:00'], { milesTenths: 500 });
    expect(billJob(job, SAMPLE_PROFILES.bridge, ctx).lines).toHaveLength(1);
  });
  it('travel time: % of the job rate WITHOUT surcharges, no minute rounding; or flat $/h', () => {
    const night = sampleJobInput({ date: '2026-11-21', from: '19:00', to: '21:00', type: 'legal', outcome: 'on_time', travel: 67 });
    const b = billJob(night, METRO, ctx);
    expect(b.lines.at(-1)).toMatchObject({ minutes: 7, rateCents: 4250, amountCents: 496 }); // 7 × 42.50 / 60 = 4.958
    const flat = with_(METRO, { travelTime: { enabled: true, freeMinutes: 0, roundingMinutes: 0, pay: { unit: 'per_hour', cents: 3000 } } });
    expect(billJob(night, flat, ctx).lines.at(-1)).toMatchObject({ minutes: 67, rateCents: 3000, amountCents: 3350 });
  });
  it('travel time at or under the free minutes → no line', () => {
    const job = sampleJobInput({ date: '2026-11-17', from: '09:00', to: '11:00', type: 'legal', outcome: 'on_time', travel: 60 });
    expect(billJob(job, METRO, ctx).lines.some((l) => l.tags.includes('travel_time'))).toBe(false);
  });
  it('reimbursable expenses become lines; others do not', () => {
    const job = completed('2026-11-17', '09:00', '11:00', ['09:00', '11:00'], {
      expenses: [
        { kind: 'tolls', amountCents: 650, reimbursable: true },
        { kind: 'meals', amountCents: 1500, reimbursable: false },
      ],
    });
    const b = billJob(job, LAKE, ctx);
    expect(b.lines.at(-1)).toEqual({ group: 'expense', expenseKind: 'tolls', amountCents: 650, tags: [] });
    expect(b.totalCents).toBe(12650);
  });
});

describe('estimate and W-2', () => {
  it('Upcoming job estimate = completed at booked times', () => {
    const job = sampleJobInput({ date: '2026-12-03', from: '09:00', to: '12:00', type: 'legal', outcome: 'no_show' });
    expect(estimateJob(job, METRO, ctx).totalCents).toBe(25500);
  });
  it('W-2: minutes × wage, half-up; crosses midnight', () => {
    expect(payW2('2026-11-22T18:00', '2026-11-22T22:00', 3200)).toBe(12800);
    expect(payW2('2026-11-22T22:00', '2026-11-23T01:10', 3200)).toBe(10133); // 190 × 32 / 60 = 101.333
    expect(payW2('2026-11-22T22:00', '2026-11-22T22:01', 3000)).toBe(50);
  });
});
