/** @jest-environment node */
// Rules added after the first agency survey (docs/khao-sat-thuc-te-2026-12-04.md): booked time on early finish, weekday
// cancellation notice, VRI minimum, travel counting toward the Minimum, travel rounding.
import { billJob, noticeMinutes, tierForNotice, weekdayMinutesBetween } from '..';
import { SAMPLE_HOLIDAYS, SAMPLE_PROFILES, sampleJobInput } from '../fixtures/sample';
import { explainJob } from '../text';
import type { JobInput, RateProfile } from '../types';

const ctx = { holidays: SAMPLE_HOLIDAYS };
const LAKE = SAMPLE_PROFILES.lakeside;
const with_ = (p: RateProfile, patch: Partial<RateProfile>): RateProfile => ({ ...p, ...patch });
const done = (date: string, from: string, to: string, actual: [string, string], extra: Partial<JobInput> = {}): JobInput => ({
  ...sampleJobInput({ date, from, to, type: 'medical', outcome: { actual } }),
  ...extra,
});

describe('earlyFinish (ADR 0001 amended)', () => {
  const early = done('2026-11-18', '09:00', '12:00', ['09:00', '11:00']); // booked 3 h, worked 2 h

  it("'actual' (default) bills the 2 h worked", () => {
    const b = billJob(early, LAKE, ctx);
    expect(b.billableMinutes).toBe(120);
    expect(b.totalCents).toBe(12000);
  });
  it("'booked' bills the 3 h booked and tags the line", () => {
    const b = billJob(early, with_(LAKE, { earlyFinish: 'booked' }), ctx);
    expect(b.billableMinutes).toBe(180);
    expect(b.totalCents).toBe(18000);
    expect(b.lines[0].tags).toContain('booked_time');
    expect(b.lines[0].tags).not.toContain('minimum');
  });
  it("'booked' still bills the Actual time when the job ran long (rounded up)", () => {
    const long = done('2026-11-18', '09:00', '12:00', ['09:00', '12:20']);
    expect(billJob(long, with_(LAKE, { earlyFinish: 'booked' }), ctx).billableMinutes).toBe(210);
  });
  it("'booked' shorter than the Minimum is the Minimum, not booked time", () => {
    const short = done('2026-11-18', '09:00', '10:00', ['09:00', '10:00']);
    const b = billJob(short, with_(LAKE, { earlyFinish: 'booked' }), ctx);
    expect(b.billableMinutes).toBe(120);
    expect(b.lines[0].tags).toContain('minimum');
    expect(b.lines[0].tags).not.toContain('booked_time');
  });
  it('the explanation says the booked time was billed', () => {
    const p = with_(LAKE, { earlyFinish: 'booked' });
    const b = billJob(early, p, ctx);
    const e = explainJob(early, p, b, { agencyName: 'Lakeside' });
    expect(e.rows.some((r) => r.text.startsWith('Billed at the booked 3.0 h'))).toBe(true);
    expect(e.sentence).toContain('Lakeside bills the booked 3.0 h');
  });
});

describe('cancellationClock', () => {
  const abs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), +d.slice(11, 13), +d.slice(14, 16)) / 60000;

  it('weekdayMinutesBetween skips Saturday and Sunday', () => {
    expect(weekdayMinutesBetween(abs('2026-11-20T15:00'), abs('2026-11-23T09:00'))).toBe(18 * 60); // Fri 15:00 → Mon 09:00
    expect(weekdayMinutesBetween(abs('2026-11-21T10:00'), abs('2026-11-22T10:00'))).toBe(0); // all weekend
    expect(weekdayMinutesBetween(abs('2026-11-23T00:00'), abs('2026-11-24T00:00'))).toBe(1440);
    expect(weekdayMinutesBetween(abs('2026-11-23T10:00'), abs('2026-11-23T09:00'))).toBe(-60); // told after the start
  });
  it('notice for a Monday 9:00 job told Friday 9:00 is exactly 24 weekday hours', () => {
    expect(noticeMinutes('2026-11-23T09:00', '2026-11-20T09:00', 'weekdays')).toBe(24 * 60);
    expect(noticeMinutes('2026-11-23T09:00', '2026-11-20T09:00')).toBe(72 * 60);
  });
  const monday = (clock: 'calendar' | 'weekdays'): { p: RateProfile; job: JobInput } => ({
    p: with_(LAKE, { cancellationClock: clock }),
    job: sampleJobInput({ date: '2026-11-23', from: '09:00', to: '11:00', type: 'medical', outcome: { cancelledAt: '2026-11-20T15:00' } }),
  });
  it('calendar clock: Friday 3 PM for Monday 9 AM is 66 h → the 48 h tier → not billable', () => {
    const { p, job } = monday('calendar');
    expect(billJob(job, p, ctx)).toMatchObject({ billable: false, totalCents: 0 });
  });
  it('weekday clock: the same cancellation is 18 weekday hours → under 24 h → 100%', () => {
    const { p, job } = monday('weekdays');
    expect(billJob(job, p, ctx).totalCents).toBe(12000);
    const n = noticeMinutes(job.bookedStart, (job.outcome as { noticeAt: string }).noticeAt, 'weekdays');
    expect(tierForNotice(p.cancellationTiers, n).tier.percent).toBe(100);
    const e = explainJob(job, p, billJob(job, p, ctx), { agencyName: 'Lakeside' });
    expect(e.rows[0].text).toContain('weekdays only');
  });
});

describe('vriMinimumMinutes', () => {
  const vri = (): JobInput => sampleJobInput({ date: '2026-11-18', from: '09:00', to: '09:30', type: 'vri', outcome: 'on_time' });
  it('null = the agency Minimum (2 h × $55 = $110)', () => {
    expect(billJob(vri(), LAKE, ctx).totalCents).toBe(11000);
  });
  it('a VRI minimum of 1 h bills 1 h × $55 = $55, an on-site job keeps 2 h', () => {
    const p = with_(LAKE, { vriMinimumMinutes: 60 });
    expect(billJob(vri(), p, ctx).totalCents).toBe(5500);
    expect(billJob(done('2026-11-18', '09:00', '09:30', ['09:00', '09:30']), p, ctx).billableMinutes).toBe(120);
  });
  it('the explanation names the VRI minimum', () => {
    const p = with_(LAKE, { vriMinimumMinutes: 60 });
    const b = billJob(vri(), p, ctx);
    const e = explainJob(vri(), p, b, { agencyName: 'Lakeside' });
    expect(e.rows.some((r) => r.text.includes('1-hour minimum'))).toBe(true);
  });
});

describe('travel counts toward the Minimum / travel rounding', () => {
  const travelProfile = (patch: Partial<RateProfile>): RateProfile =>
    with_(LAKE, { travelTime: { enabled: true, freeMinutes: 0, roundingMinutes: 0, pay: { unit: 'per_hour', cents: 3000 } }, ...patch });
  const job = done('2026-11-18', '09:00', '10:00', ['09:00', '10:00'], { travelMinutes: 30 });

  it('off: 2 h service $120 + 30 min travel $15 = $135', () => {
    expect(billJob(job, travelProfile({}), ctx).totalCents).toBe(13500);
  });
  it('on: service raised only to 2 h − 30 min = 1.5 h ($90) + travel $15 = $105 (2 h in all)', () => {
    const b = billJob(job, travelProfile({ travelCountsTowardMinimum: true }), ctx);
    expect(b.billableMinutes).toBe(90);
    expect(b.totalCents).toBe(10500);
  });
  it('on, travel not paid (travel time off): the Minimum is the full 2 h', () => {
    const p = with_(LAKE, { travelCountsTowardMinimum: true });
    expect(billJob(job, p, ctx).billableMinutes).toBe(120);
  });
  it('travel rounded up to ¼ h: 40 min → 45 min × $30/h = $22.50', () => {
    const p = travelProfile({ travelTime: { enabled: true, freeMinutes: 0, roundingMinutes: 15, pay: { unit: 'per_hour', cents: 3000 } } });
    const j = done('2026-11-18', '09:00', '11:00', ['09:00', '11:00'], { travelMinutes: 40 });
    const b = billJob(j, p, ctx);
    expect(b.lines.find((l) => l.tags.includes('travel_time'))).toMatchObject({ minutes: 45, amountCents: 2250 });
  });
  it('free minutes come off before rounding: 40 min, 10 free → 30 paid', () => {
    const p = travelProfile({ travelTime: { enabled: true, freeMinutes: 10, roundingMinutes: 15, pay: { unit: 'per_hour', cents: 3000 } } });
    const j = done('2026-11-18', '09:00', '11:00', ['09:00', '11:00'], { travelMinutes: 40 });
    expect(billJob(j, p, ctx).lines.find((l) => l.tags.includes('travel_time'))?.minutes).toBe(30);
  });
});

describe('negotiated terms of one job: rate override, flat fee, unpaid break', () => {
  const base = () => done('2026-11-18', '09:00', '12:00', ['09:00', '12:00']); // 3 h medical, $60/h → $180

  it('rate override replaces the type rate for this job only: 3 h × $80 = $240', () => {
    const b = billJob({ ...base(), rateOverrideCents: 8000 }, LAKE, ctx);
    expect(b.totalCents).toBe(24000);
    expect(b.lines[0].tags).toContain('rate_override');
  });
  it('rate override still takes the weekend surcharge on top: Sat 2 h × ($80 + $10) = $180', () => {
    const sat = { ...done('2026-11-21', '10:00', '12:00', ['10:00', '12:00']), rateOverrideCents: 8000 };
    expect(billJob(sat, LAKE, ctx).totalCents).toBe(18000);
  });
  it('flat fee replaces hours, minimum and surcharges; travel and expenses are still billed', () => {
    const job = {
      ...done('2026-11-21', '10:00', '11:00', ['10:00', '11:00'], { milesTenths: 300 }),
      flatFeeCents: 25000,
      expenses: [{ kind: 'parking' as const, amountCents: 1200, reimbursable: true }],
    };
    const b = billJob(job, LAKE, ctx);
    expect(b.lines[0]).toMatchObject({ group: 'service', amountCents: 25000, tags: ['flat_rate'] });
    expect(b.surcharges).toEqual([]);
    expect(b.totalCents).toBe(25000 + 700 + 1200); // 30 mi round trip − 20 free = 10 mi × $0.70
  });
  it('a cancelled job pays its percent of the flat fee; a 0% cancellation is not billable', () => {
    const cancel = (at: string) => ({
      ...sampleJobInput({ date: '2026-11-25', from: '09:00', to: '11:00', type: 'medical', outcome: { cancelledAt: at } }),
      flatFeeCents: 25000,
    });
    expect(billJob(cancel('2026-11-24T15:00'), LAKE, ctx).totalCents).toBe(25000); // 18 h → 100%
    expect(billJob(cancel('2026-11-20T09:00'), LAKE, ctx).billable).toBe(false);
    const half = billJob(cancel('2026-11-24T00:00'), LAKE, ctx); // 33 h → 50%
    expect(half.totalCents).toBe(12500);
  });
  it('unpaid break comes off the worked time before rounding: 3 h − 30 min = 2.5 h → $150', () => {
    const b = billJob({ ...base(), unpaidBreakMinutes: 30 }, LAKE, ctx);
    expect(b.billableMinutes).toBe(150);
    expect(b.totalCents).toBe(15000);
    const e = explainJob({ ...base(), unpaidBreakMinutes: 30 }, LAKE, b, { agencyName: 'Lakeside' });
    expect(e.rows.some((r) => r.text.startsWith('Unpaid break −30 min = 2 h 30 min'))).toBe(true);
  });
  it('a break longer than the job leaves 0 worked minutes → the Minimum', () => {
    expect(billJob({ ...base(), unpaidBreakMinutes: 400 }, LAKE, ctx).billableMinutes).toBe(120);
  });
});
