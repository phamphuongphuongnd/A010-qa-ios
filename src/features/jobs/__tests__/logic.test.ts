/**
 * S2 pure logic: chips, "when" lines, period labels (model) · S-03 form (defaults, errors, +1 day, W-2) · S-07 filters ·
 * S-06 explanation steps and the live result boxes against the §8.2 sample jobs (mockups 03–06).
 */
import { billJob, explainJob } from '@/domain';
import { SAMPLE_HOLIDAYS, SAMPLE_JOBS, SAMPLE_PROFILES } from '@/domain/fixtures/sample';

import type { Job } from '@/db/types';

import { explainSteps } from '../explain';
import {
  actualOutcome,
  bookedOf,
  draftFromJob,
  duplicateDraft,
  endsNextDay,
  firstError,
  isDirty,
  newDraft,
  switchMode,
  toFields,
  validateDraft,
  type JobDraft,
} from '../jobForm';
import { clearFilters, filterJobs, groupByDay, isFiltered, normalizeQuery, type JobsFilter } from '../jobsList';
import { completedParts, estimateParts, outcomeParts, w2Parts } from '../live';
import { isNow, jobChipStatus, jobWhen, needsClosing, shortName, shortPeriod, timeRange, toggleOverride } from '../model';

const NOW = '2026-12-02T10:00';
let nextId = 1;

function job(p: Partial<Job>): Job {
  return {
    id: nextId++,
    agencyId: 1,
    w2Id: null,
    jobNo: null,
    type: 'medical',
    bookedStart: '2026-12-02T13:00',
    bookedEnd: '2026-12-02T15:00',
    offeredAt: null,
    location: null,
    note: null,
    team: false,
    status: 'upcoming',
    actualStart: null,
    actualEnd: null,
    cancelNoticeAt: null,
    milesTenths: 0,
    travelMin: 0,
    surchargeOverrides: {},
    rateOverrideCents: null,
    flatFeeCents: null,
    unpaidBreakMin: 0,
    overrunToldAt: null,
    portalEnteredOn: null,
    ruleSnapshot: null,
    billing: null,
    wageCents: null,
    totalCents: 0,
    invoiceId: null,
    closedAt: null,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    isSample: false,
    ...p,
  };
}

const sample = (id: string) => SAMPLE_JOBS.find((j) => j.id === id)!;

describe('model', () => {
  it('derives the job chip from status + clock (product.md §5.0)', () => {
    expect(jobChipStatus(job({ bookedStart: '2026-12-01T10:00', bookedEnd: '2026-12-01T12:00' }), NOW)).toBe('needs_closing');
    expect(jobChipStatus(job({}), NOW)).toBe('upcoming');
    expect(jobChipStatus(job({ status: 'completed' }), NOW)).toBe('completed');
    expect(jobChipStatus(job({ status: 'no_show' }), NOW)).toBe('no_show');
    expect(jobChipStatus(job({ status: 'cancelled', totalCents: 12000 }), NOW)).toBe('cancelled_billable');
    expect(jobChipStatus(job({ status: 'cancelled', totalCents: 0 }), NOW)).toBe('cancelled_unbilled');
  });

  it('knows "Now" and Needs closing, also across midnight', () => {
    const night = job({ bookedStart: '2026-12-01T22:00', bookedEnd: '2026-12-01T02:00' });
    expect(isNow(night, '2026-12-02T01:00')).toBe(true);
    expect(needsClosing(night, '2026-12-02T01:00')).toBe(false);
    expect(needsClosing(night, '2026-12-02T02:00')).toBe(true);
    expect(isNow(job({ bookedStart: '2026-12-02T09:30', bookedEnd: '2026-12-02T11:00' }), NOW)).toBe(true);
  });

  it('formats the card lines like the mockups', () => {
    expect(timeRange('2026-12-01T10:00', '2026-12-01T12:00')).toBe('10:00 AM – 12:00 PM');
    expect(timeRange('2026-12-02T08:00', '2026-12-02T09:00')).toBe('8:00 – 9:00 AM');
    expect(timeRange('2026-12-02T22:00', '2026-12-02T02:00')).toBe('10:00 PM – 2:00 AM (+1 day)');
    expect(jobWhen(job({ type: 'community', bookedStart: '2026-12-01T10:00', bookedEnd: '2026-12-01T12:00' }), { date: true })).toBe(
      'Tue, Dec 1 · 10:00 AM – 12:00 PM · Community',
    );
    expect(jobWhen(job({}), { date: false })).toBe('1:00 – 3:00 PM · Medical');
    expect(jobWhen(job({ agencyId: null, w2Id: 1, bookedStart: '2026-12-05T08:00', bookedEnd: '2026-12-05T12:00' }), { date: true })).toBe(
      'Sat, Dec 5 · 8:00 AM – 12:00 PM',
    );
  });

  it('labels periods and short names', () => {
    expect(shortPeriod('2026-11-16', '2026-11-29')).toBe('Nov 16–29');
    expect(shortPeriod('2026-11-01', '2026-11-30')).toBe('Nov 2026');
    expect(shortPeriod('2026-11-30', '2026-12-13')).toBe('Nov 30–Dec 13');
    expect(shortPeriod('2026-11-17', '2026-11-17')).toBe('Nov 17');
    expect(shortName('Lakeside Interpreting')).toBe('Lakeside');
  });
});

describe('S-03 job form', () => {
  const base = () => newDraft({ now: NOW, mode: 'upcoming', lastPayer: { agencyId: 3 } });

  it('defaults: last payer, today, next whole hour for 2 h, Offered at = now', () => {
    const d = base();
    expect(d.payer).toEqual({ agencyId: 3 });
    expect(d.date).toBe('2026-12-02');
    expect([d.start, d.end]).toEqual([11 * 60, 13 * 60]);
    expect(d.offeredAt).toBe(NOW);
    const done = newDraft({ now: NOW, mode: 'done', lastPayer: null, agencyId: 7 });
    expect(done.payer).toEqual({ agencyId: 7 });
    expect(done.offeredAt).toBeNull();
    expect([done.start, done.end]).toEqual([8 * 60, 10 * 60]);
  });

  it('switching mode moves Offered at only while untouched', () => {
    const d = base();
    expect(switchMode(d, 'done', { now: NOW, offeredTouched: false }).offeredAt).toBeNull();
    expect(switchMode(d, 'done', { now: NOW, offeredTouched: true }).offeredAt).toBe(NOW);
  });

  it('validates per product.md S-03', () => {
    const today = '2026-12-02';
    expect(validateDraft({ ...base(), payer: null }, { today, showActual: false }).payer).toBe('payer');
    expect(validateDraft({ ...base(), start: 600, end: 600 }, { today, showActual: false }).times).toBe('endAfterStart');
    expect(validateDraft({ ...base(), start: 6 * 60, end: 23 * 60 }, { today, showActual: false }).times).toBe('tooLong');
    expect(validateDraft({ ...base(), date: '2027-12-03' }, { today, showActual: false }).date).toBe('tooFar');
    const actualBad: JobDraft = { ...base(), actualStart: 600, actualEnd: 600 };
    expect(validateDraft(actualBad, { today, showActual: false }).actual).toBeUndefined();
    expect(validateDraft(actualBad, { today, showActual: true }).actual).toBe('endAfterStart');
    expect(firstError({ times: 'x', payer: 'y' })).toBe('payer');
    // 10 PM – 2 AM is a 4-hour job ending the next day.
    const night = { ...base(), start: 22 * 60, end: 2 * 60 };
    expect(validateDraft(night, { today, showActual: false })).toEqual({});
    expect(endsNextDay(night.start, night.end)).toBe(true);
    expect(bookedOf(night)).toEqual({ bookedStart: '2026-12-02T22:00', bookedEnd: '2026-12-02T02:00' });
  });

  it('builds service fields (W-2: no team, no surcharges) and the completed outcome', () => {
    const d: JobDraft = { ...base(), payer: { w2Id: 2 }, team: true, jobNo: '  ', location: ' Clinic ', surchargeOverrides: { after_hours: 'on' } };
    const f = toFields(d, { showTravel: false });
    expect(f).toMatchObject({ agencyId: null, w2Id: 2, team: false, jobNo: null, location: 'Clinic', surchargeOverrides: {} });
    expect('milesTenths' in f).toBe(false);
    expect(toFields({ ...base(), milesTenths: 120 }, { showTravel: true }).milesTenths).toBe(120);
    expect(actualOutcome({ ...base(), actualStart: 540, actualEnd: 610 })).toEqual({
      kind: 'completed',
      actualStart: '2026-12-02T09:00',
      actualEnd: '2026-12-02T10:10',
    });
  });

  it('edit / duplicate drafts and dirty', () => {
    const j = job({ jobNo: 'LKS-1', status: 'completed', actualStart: '2026-11-17T09:00', actualEnd: '2026-11-17T10:10', bookedStart: '2026-11-17T09:00', bookedEnd: '2026-11-17T10:00', milesTenths: 120, location: 'Clinic' });
    const d = draftFromJob(j, []);
    expect(d).toMatchObject({ mode: 'done', jobNo: 'LKS-1', actualEnd: 610, milesTenths: 120, location: 'Clinic' });
    expect(isDirty(d, draftFromJob(j, []))).toBe(false);
    expect(isDirty({ ...d, note: 'x' }, d)).toBe(true);
    const dup = duplicateDraft(j, { now: NOW });
    expect(dup).toMatchObject({ mode: 'upcoming', jobNo: '', date: '2026-12-02', start: 540, end: 600, milesTenths: null, location: 'Clinic' });
  });
});

describe('S-03 / S-04 special terms (rate for this job, flat fee, unpaid break)', () => {
  const base = () => newDraft({ now: NOW, mode: 'done', lastPayer: { agencyId: 3 } });
  const today = '2026-12-02';

  it('draft ↔ fields round trip', () => {
    const d: JobDraft = { ...base(), rateOverrideCents: 9000, flatFeeCents: 25000, actualStart: 8 * 60, actualEnd: 10 * 60, unpaidBreakMin: 30 };
    expect(toFields(d, { showTravel: true })).toMatchObject({ rateOverrideCents: 9000, flatFeeCents: 25000, unpaidBreakMin: 30 });
    // Nothing typed → null / 0 (not undefined: updateJob must clear a term the user emptied).
    expect(toFields(base(), { showTravel: true })).toMatchObject({ rateOverrideCents: null, flatFeeCents: null, unpaidBreakMin: 0 });
    const j = job({ status: 'completed', actualStart: '2026-12-02T08:00', actualEnd: '2026-12-02T10:00', rateOverrideCents: 9000, flatFeeCents: null, unpaidBreakMin: 30 });
    const back = draftFromJob(j, []);
    expect(back).toMatchObject({ rateOverrideCents: 9000, flatFeeCents: null, unpaidBreakMin: 30 });
    expect(isDirty(back, draftFromJob(j, []))).toBe(false);
    expect(isDirty({ ...back, flatFeeCents: 1 }, back)).toBe(true);
    expect(draftFromJob(job({ unpaidBreakMin: 0 }), []).unpaidBreakMin).toBeNull();
  });

  it('Duplicate keeps the agreed terms but not the break', () => {
    const j = job({ status: 'completed', rateOverrideCents: 9000, flatFeeCents: 25000, unpaidBreakMin: 30, actualStart: '2026-11-17T09:00', actualEnd: '2026-11-17T11:00' });
    expect(duplicateDraft(j, { now: NOW })).toMatchObject({ rateOverrideCents: 9000, flatFeeCents: 25000, unpaidBreakMin: null });
  });

  it('a break as long as the actual time is an error that Save scrolls to (after Actual)', () => {
    const d: JobDraft = { ...base(), actualStart: 9 * 60, actualEnd: 10 * 60 };
    expect(validateDraft({ ...d, unpaidBreakMin: 30 }, { today, showActual: true })).toEqual({});
    expect(validateDraft({ ...d, unpaidBreakMin: 59 }, { today, showActual: true })).toEqual({});
    expect(validateDraft({ ...d, unpaidBreakMin: 60 }, { today, showActual: true })).toEqual({ break: 'breakTooLong' });
    expect(validateDraft({ ...d, unpaidBreakMin: 90 }, { today, showActual: true }).break).toBe('breakTooLong');
    // Across midnight the span is 22:00 → 01:00 = 180 min.
    const night: JobDraft = { ...d, actualStart: 22 * 60, actualEnd: 60 };
    expect(validateDraft({ ...night, unpaidBreakMin: 179 }, { today, showActual: true }).break).toBeUndefined();
    expect(validateDraft({ ...night, unpaidBreakMin: 180 }, { today, showActual: true }).break).toBe('breakTooLong');
    // Not shown (Upcoming) → not checked; a time error comes first; 0 / empty is "no break".
    expect(validateDraft({ ...d, unpaidBreakMin: 90 }, { today, showActual: false }).break).toBeUndefined();
    expect(validateDraft({ ...d, actualEnd: 9 * 60, unpaidBreakMin: 90 }, { today, showActual: true })).toEqual({ actual: 'endAfterStart' });
    expect(validateDraft({ ...d, unpaidBreakMin: 0 }, { today, showActual: true })).toEqual({});
    expect(firstError({ break: 'breakTooLong', times: 'x' })).toBe('times');
    expect(firstError({ break: 'breakTooLong' })).toBe('break');
  });

  it('W-2 ignores the terms and the break (no field, no error, nothing saved)', () => {
    const d: JobDraft = { ...base(), payer: { w2Id: 2 }, rateOverrideCents: 9000, flatFeeCents: 25000, unpaidBreakMin: 500, actualStart: 540, actualEnd: 600 };
    const f = toFields(d, { showTravel: true });
    expect('rateOverrideCents' in f).toBe(false);
    expect('flatFeeCents' in f).toBe(false);
    expect('unpaidBreakMin' in f).toBe(false);
    expect(validateDraft(d, { today, showActual: true })).toEqual({});
  });

  describe('live result text', () => {
    const l1 = () => {
      const s = sample('L1');
      const p = SAMPLE_PROFILES[s.agency];
      const withTerms = (t: Partial<typeof s.input>) => {
        const input = { ...s.input, ...t };
        return { input, p, billing: billJob(input, p, { holidays: SAMPLE_HOLIDAYS }) };
      };
      return withTerms;
    };

    it('flat fee: no "0.0 h × $0.00", the fee is the total', () => {
      const { input, p, billing } = l1()({ flatFeeCents: 30000 });
      expect(estimateParts(billing)).toEqual({ lead: 'Estimated', bold: 'Flat fee', totalCents: 30000 });
      expect(completedParts(input, p, billing)).toEqual({ lead: '1 h 10 min worked →', bold: 'flat fee', tail: undefined, totalCents: 30000 });
    });

    it('flat fee plus paid travel keeps the extras in the second line', () => {
      const { input, p, billing } = l1()({ flatFeeCents: 30000, milesTenths: 260 });
      const parts = completedParts(input, p, billing);
      expect(parts.bold).toBe('flat fee');
      expect(parts.tail).toBe('+ mileage $4.20');
      expect(parts.totalCents).toBe(30420);
    });

    it('rate agreed for this job: the hourly shows in the estimate and in the second line', () => {
      const { input, p, billing } = l1()({ rateOverrideCents: 9000 });
      expect(estimateParts(billing)).toEqual({ lead: 'Estimated', bold: '2.0 h × $90.00', tail: 'rate agreed for this job', totalCents: 18000 });
      expect(completedParts(input, p, billing)).toMatchObject({ bold: '2.0 h billed', tail: '2-hour minimum · rate agreed for this job', totalCents: 18000 });
    });

    it('unpaid break: worked time is after the break, and the break is named', () => {
      const s = sample('L1');
      const p = SAMPLE_PROFILES[s.agency];
      const input = { ...s.input, unpaidBreakMinutes: 10 };
      const billing = billJob(input, p, { holidays: SAMPLE_HOLIDAYS });
      expect(completedParts(input, p, billing)).toMatchObject({ lead: '1 h worked →', bold: '2.0 h billed', tail: '− 10 min unpaid break · 2-hour minimum' });
    });

    it('cancelled with a flat fee says "Flat fee" (S-05)', () => {
      const s = sample('L5');
      const p = SAMPLE_PROFILES[s.agency];
      const input = { ...s.input, flatFeeCents: 30000 };
      const billing = billJob(input, p, { holidays: SAMPLE_HOLIDAYS });
      expect(outcomeParts(input, p, billing)).toMatchObject({ lead: 'Billable', bold: 'Flat fee', totalCents: 30000 });
    });
  });
});

describe('S-07 jobs list', () => {
  const list = [
    job({ id: 1, bookedStart: '2026-12-03T09:00', bookedEnd: '2026-12-03T12:00', jobNo: 'MLLS-9' }),
    job({ id: 2, bookedStart: '2026-12-01T10:00', bookedEnd: '2026-12-01T12:00', jobNo: 'LKS-55790' }),
    job({ id: 3, status: 'completed', bookedStart: '2026-12-01T09:00', bookedEnd: '2026-12-01T11:00', agencyId: 2 }),
    job({ id: 4, status: 'no_show', bookedStart: '2026-11-23T14:00', bookedEnd: '2026-11-23T15:00' }),
    job({ id: 5, agencyId: null, w2Id: 1, bookedStart: '2026-12-05T08:00', bookedEnd: '2026-12-05T12:00' }),
  ];
  const f = (p: Partial<JobsFilter>): JobsFilter => ({ segment: 'all', payers: [], statuses: [], query: '', ...p });
  const ids = (jobs: Job[]) => jobs.map((j) => j.id);

  it('segments: Upcoming soonest first; Needs closing is Past; Past newest first', () => {
    expect(ids(filterJobs(list, f({ segment: 'upcoming' }), NOW))).toEqual([1, 5]);
    expect(ids(filterJobs(list, f({ segment: 'past' }), NOW))).toEqual([2, 3, 4]);
    expect(ids(filterJobs(list, f({}), NOW))).toEqual([5, 1, 2, 3, 4]);
  });

  it('filters by agency, status and job #', () => {
    expect(ids(filterJobs(list, f({ payers: ['a2', 'w1'] }), NOW))).toEqual([5, 3]);
    expect(ids(filterJobs(list, f({ statuses: ['needs_closing'] }), NOW))).toEqual([2]);
    expect(ids(filterJobs(list, f({ statuses: ['completed', 'no_show'] }), NOW))).toEqual([3, 4]);
    expect(ids(filterJobs(list, f({ query: '#lks-557' }), NOW))).toEqual([2]);
    expect(ids(filterJobs(list, f({ segment: 'upcoming', statuses: ['no_show'] }), NOW))).toEqual([]);
    expect(normalizeQuery(' #LKS 55 ')).toBe('lks55');
  });

  it('groups by booked day and clears filters', () => {
    const g = groupByDay(filterJobs(list, f({ segment: 'past' }), NOW));
    expect(g.map((x) => [x.date, x.jobs.length])).toEqual([
      ['2026-12-01', 2],
      ['2026-11-23', 1],
    ]);
    const busy = f({ payers: ['a1'], statuses: ['completed'], query: 'x', segment: 'past' });
    expect(isFiltered(busy)).toBe(true);
    expect(clearFilters(busy)).toEqual(f({ segment: 'past' }));
  });
});

describe('S-06 "How this was billed" (mockup 05)', () => {
  const steps = (id: string) => {
    const s = sample(id);
    const p = SAMPLE_PROFILES[s.agency];
    const billing = billJob(s.input, p, { holidays: SAMPLE_HOLIDAYS });
    return explainSteps(explainJob(s.input, p, billing, { agencyName: 'Lakeside' }).rows);
  };

  it('L1: minimum applied', () => {
    const { steps: st, totalCents } = steps('L1');
    expect(st.map((s) => [s.text, s.detail ?? null, s.value ?? null])).toEqual([
      ['Worked 1 h 10 min', '9:00–10:10 AM', null],
      ['Rounded up to 1 h 15 min', '15-min increment', null],
      ['Raised to 2.0 h', '2-hour minimum', null],
      ['Medical rate', null, '$60.00/h'],
      ['2.0 h × $60.00', null, '$120.00'],
      ['Mileage: 12 mi round trip', 'First 20 mi unpaid', '$0.00'],
    ]);
    expect(st[4]!.calc).toBe(true);
    expect(st.map((s) => s.icon)).toEqual(['clock', 'arrow-r', 'arrow-r', 'dollar', 'check', 'car']);
    expect(totalCents).toBe(12000);
  });

  it('L4: after-hours + paid miles', () => {
    const { steps: st, totalCents } = steps('L4');
    expect(st.find((s) => s.text === 'After-hours')).toMatchObject({ value: '+$10.00/h', icon: 'moon' });
    expect(st.find((s) => s.calc)).toMatchObject({ text: '2.0 h × $70.00', value: '$140.00' });
    expect(st.find((s) => s.icon === 'car')).toMatchObject({ text: 'Mileage: 26 mi round trip', detail: 'First 20 mi unpaid · 6 mi × $0.70', value: '$4.20' });
    expect(totalCents).toBe(14420);
  });

  it('L2: team rate + reimbursed parking; L6: not billable', () => {
    const l2 = steps('L2');
    expect(l2.steps.find((s) => s.icon === 'team')).toMatchObject({ text: 'Team rate', value: '$50.00/h' });
    expect(l2.steps.find((s) => s.text.startsWith('Parking'))).toMatchObject({ text: 'Parking', detail: 'reimbursed', value: '$12.00' });
    expect(l2.totalCents).toBe(19680);
    const l6 = steps('L6');
    expect(l6.totalCents).toBe(0);
    expect(l6.steps[0]).toMatchObject({ text: 'Cancelled with 48 h notice', icon: 'x' });
  });
});

describe('live result boxes', () => {
  const run = (id: string) => {
    const s = sample(id);
    const p = SAMPLE_PROFILES[s.agency];
    return { s, p, billing: billJob(s.input, p, { holidays: SAMPLE_HOLIDAYS }) };
  };

  it('S-04 L1: "1 h 10 min worked → 2.0 h billed · 2-hour minimum"', () => {
    const { s, p, billing } = run('L1');
    expect(completedParts(s.input, p, billing)).toEqual({
      lead: '1 h 10 min worked →',
      bold: '2.0 h billed',
      tail: '2-hour minimum',
      totalCents: 12000,
    });
  });

  it('S-03 estimate and W-2', () => {
    const { billing } = run('L5');
    expect(estimateParts(billing)).toMatchObject({ lead: 'Estimated', bold: '2.0 h × $60.00' });
    expect(w2Parts('2026-11-29T08:00', '2026-11-29T12:00', 3200)).toMatchObject({ bold: '4 h × $32.00', totalCents: 12800 });
  });

  it('S-05: billable cancel, 0% tier, no-show with mileage', () => {
    const l5 = run('L5');
    expect(outcomeParts(l5.s.input, l5.p, l5.billing)).toMatchObject({ lead: 'Billable', bold: '2.0 h × $60.00', totalCents: 12000 });
    const l6 = run('L6');
    expect(outcomeParts(l6.s.input, l6.p, l6.billing)).toMatchObject({ lead: 'Not billable (48 h or more notice)', muted: true, totalCents: 0 });
    const l7 = run('L7');
    expect(outcomeParts(l7.s.input, l7.p, l7.billing)).toMatchObject({
      lead: 'No-show: 100% of 2.0 h = $120.00',
      bold: '+ mileage $7.00',
      totalCents: 12700,
    });
  });

  it('S-04 surcharge chip cycles Auto → set by you → Auto', () => {
    const once = toggleOverride({}, 'after_hours', false);
    expect(once).toEqual({ after_hours: 'on' });
    expect(toggleOverride(once, 'after_hours', false)).toEqual({});
    expect(toggleOverride({}, 'weekend_holiday', true)).toEqual({ weekend_holiday: 'off' });
  });
});
