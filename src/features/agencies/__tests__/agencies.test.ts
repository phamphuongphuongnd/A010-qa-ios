
import { defaultRateProfile } from '@/domain';
import { SAMPLE_HOLIDAYS, SAMPLE_PROFILES } from '@/domain/fixtures/sample';
import type { RateProfile } from '@/domain/types';

import { createAgency, getAgencyWithRules, getRateProfile } from '@/db/repos/agencies';
import { getW2Source } from '@/db/repos/w2';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { loadSampleData } from '@/sample/load';
import { engine } from '@/services/engine';

import { agencyList } from '../hooks';
import {
  NEW_KEY,
  clearDraft,
  draftFromAgency,
  getDraft,
  isDraftDirty,
  newAgencyDraft,
  nextColor,
  rulesChanged,
  setDraft,
  updateDraft,
  withName,
} from '../draft';
import { initialPreview, previewJob, runPreview } from '../preview';
import { hasJobs, jobsToRecalculate, removeAgency, removeW2, saveAgency, saveW2, setAgencyArchived } from '../save';
import { billedMinutes, cycleLabel, hoursExample, invoicingSummary, sectionSummary } from '../summary';
import { addTier, lastBandHours, removeTier, setTier } from '../tiers';
import { firstInvalidSection, validateFields, validateSection, validateTiers } from '../validate';

// hooks.ts imports @/db (the phone database): Jest gets an in-memory one.
jest.mock('@/db/client', () => ({ db: jest.requireActual('@/db/testing/testDb').makeTestDb(), DB_NAME: 'test.db' }));

const LKS = SAMPLE_PROFILES.lakeside;
const deps = (db: AppDb) => ({ db, engine, today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' });

describe('S-09 section summaries (mockup 07, Lakeside)', () => {
  it('reads like the mockup', () => {
    expect(sectionSummary('rates', LKS, false)).toBe('$55 base · Medical $60 · Legal $70 · Team $50');
    expect(sectionSummary('hours', LKS, false)).toBe('2-hour minimum · round up to 15 min');
    expect(sectionSummary('surcharges', LKS, false)).toBe('After-hours · Weekend/holiday · Short notice');
    expect(sectionSummary('cancellations', LKS, false)).toBe('48 h+ free · 24–48 h 50% · under 24 h 100%');
    expect(sectionSummary('travel', LKS, false)).toBe('$0.70/mi over 20 mi · parking & tolls');
    expect(sectionSummary('invoicing', LKS, false)).toBe('Every 2 weeks · Net 30 · LKS-101 next');
    expect(invoicingSummary(SAMPLE_PROFILES.bridge, true)).toBe('Agency portal · Twice a month · Net 30');
  });

  it('pay schedule replaces "Net 30" in the Invoicing summary', () => {
    const billing = (b: object) => ({ ...LKS, billing: { ...LKS.billing, ...b } });
    expect(sectionSummary('invoicing', billing({ paySchedule: { kind: 'twice_monthly' } }), false)).toBe('Every 2 weeks · 15th & last day · LKS-101 next');
    expect(sectionSummary('invoicing', billing({ paySchedule: { kind: 'weekly', weekday: 5 } }), false)).toBe('Every 2 weeks · Weekly, Fri · LKS-101 next');
  });

  it('submit deadline must be 1–365 days when on', () => {
    const billing = (d: number | null) => ({ ...LKS, billing: { ...LKS.billing, submitWithinDays: d } });
    expect(validateSection('invoicing', billing(null), false).submitWithinDays).toBeUndefined();
    expect(validateSection('invoicing', billing(30), false).submitWithinDays).toBeUndefined();
    expect(validateSection('invoicing', billing(365), false).submitWithinDays).toBeUndefined();
    for (const bad of [0, 366, 1.5]) expect(validateSection('invoicing', billing(bad), false).submitWithinDays).toBe('Enter 1 to 365 days');
  });

  it('defaults (§5.1) say "None" / "No travel pay"', () => {
    const p = defaultRateProfile('Lakeside', '2026-12-02');
    expect(sectionSummary('surcharges', p, false)).toBe('None');
    expect(sectionSummary('travel', p, false)).toBe('No travel pay');
    expect(sectionSummary('cancellations', p, false)).toBe('48 h+ free · under 48 h 100%');
    expect(cycleLabel(p.billing.cycle)).toBe('Every 2 weeks · from Mon, Nov 30');
    expect(cycleLabel({ kind: 'weekly', weekStartsOn: 1 })).toBe('Weekly · from Monday');
  });

  it('S-09b live example', () => {
    expect(hoursExample(120, 15)).toEqual({
      title: 'A 1 h 10 min job bills 2.0 h',
      steps: '1 h 10 min → rounded up to 1 h 15 min → raised to the 2-hour minimum.',
    });
    expect(hoursExample(0, 0).steps).toBe('1 h 10 min → billed as worked.');
    expect([70, 125, 200].map((m) => billedMinutes(m, 120, 15))).toEqual([120, 135, 210]);
  });
});

describe('S-09 draft', () => {
  it('new draft = §5.1 defaults with the first free colour; prefix follows the name until typed', () => {
    let d = newAgencyDraft('2026-12-02', ['blue']);
    expect(d.fields.color).toBe('orange');
    expect(d.rules.baseRateCents).toBe(5000);
    expect(isDraftDirty(d)).toBe(false);
    d = withName(d, 'Lakeside Interpreting');
    expect(d.rules.billing.prefix).toBe('LAK-');
    expect(isDraftDirty(d)).toBe(true);
    d = { ...d, rules: { ...d.rules, billing: { ...d.rules.billing, prefix: 'LKS-' } } };
    d = withName(d, 'Lakeside');
    expect(d.rules.billing.prefix).toBe('LKS-');
    expect(nextColor(['blue', 'orange', 'purple', 'green', 'red', 'sky', 'pink', 'slate'])).toBe('blue');
  });

  it('store: set / update / clear by key', () => {
    const d = newAgencyDraft('2026-12-02', []);
    setDraft(NEW_KEY, d);
    updateDraft(NEW_KEY, (x) => ({ ...x, fields: { ...x.fields, isPortal: true } }));
    expect(getDraft(NEW_KEY)?.fields.isPortal).toBe(true);
    expect(rulesChanged(getDraft(NEW_KEY)!)).toBe(false);
    clearDraft(NEW_KEY);
    expect(getDraft(NEW_KEY)).toBeNull();
  });
});

describe('validation', () => {
  it('fields: name required, email shape', () => {
    const f = newAgencyDraft('2026-12-02', []).fields;
    expect(Object.keys(validateFields(f))).toEqual(['name']);
    expect(Object.keys(validateFields({ ...f, name: 'A', billingEmail: 'nope' }))).toEqual(['billingEmail']);
  });

  it('pages: rates > 0, surcharge amounts, tiers order, invoicing', () => {
    expect(validateSection('rates', { ...LKS, baseRateCents: 0 }, false).baseRate).toBe('Enter a rate above $0');
    expect(validateSection('rates', { ...LKS, typeRatesCents: { legal: 0 } }, false)['type.legal']).toBeDefined();
    const ah = { ...LKS.afterHours, fromMinute: 600, toMinute: 600 };
    expect(validateSection('surcharges', { ...LKS, afterHours: ah }, false)['afterHours.window']).toBeDefined();
    expect(validateSection('surcharges', { ...LKS, shortNotice: { ...LKS.shortNotice, underHours: 0 } }, false)['shortNotice.hours']).toBeDefined();
    expect(validateTiers([{ minNoticeHours: 24, percent: 50 }, { minNoticeHours: 48, percent: 0 }, { minNoticeHours: 0, percent: 100 }])['tier.1.hours']).toBe(
      'Tiers must go from longest to shortest notice',
    );
    expect(validateTiers([{ minNoticeHours: 48, percent: 120 }, { minNoticeHours: 0, percent: 100 }])['tier.0.percent']).toBe('Percent must be 0–100');
    const bad: RateProfile = { ...LKS, billing: { ...LKS.billing, prefix: ' ', nextNumber: 0 } };
    expect(Object.keys(validateSection('invoicing', bad, false)).sort()).toEqual(['nextNumber', 'prefix']);
    expect(validateSection('invoicing', bad, true)).toEqual({});
    expect(firstInvalidSection(bad, false)).toBe('invoicing');
    for (const p of Object.values(SAMPLE_PROFILES)) expect(firstInvalidSection(p, false)).toBeNull();
  });
});

describe('S-09d tiers', () => {
  const base = [
    { minNoticeHours: 48, percent: 0 },
    { minNoticeHours: 0, percent: 100 },
  ];
  it('adds a band above the last one, up to 4', () => {
    const t3 = addTier(base);
    expect(t3).toEqual([
      { minNoticeHours: 48, percent: 0 },
      { minNoticeHours: 24, percent: 50 },
      { minNoticeHours: 0, percent: 100 },
    ]);
    expect(validateTiers(t3)).toEqual({});
    const t4 = addTier(t3);
    expect(t4).toHaveLength(4);
    expect(addTier(t4)).toHaveLength(4);
    expect(addTier([{ minNoticeHours: 0, percent: 100 }])).toEqual([
      { minNoticeHours: 24, percent: 0 },
      { minNoticeHours: 0, percent: 100 },
    ]);
  });
  it('never removes or moves the last band', () => {
    expect(removeTier(base, 1)).toEqual(base);
    expect(removeTier(base, 0)).toEqual([{ minNoticeHours: 0, percent: 100 }]);
    expect(setTier(base, 1, { minNoticeHours: 5, percent: 90 })[1]).toEqual({ minNoticeHours: 0, percent: 90 });
    expect(lastBandHours(base)).toBe(48);
    expect(lastBandHours([{ minNoticeHours: 0, percent: 100 }])).toBeNull();
  });
});

describe('S-09 Try a job (real engine)', () => {
  it('Lakeside 6:30–8:05 PM Medical, 26 mi → $144.20 (mockup 07)', () => {
    const s = { ...initialPreview('2026-11-24', LKS), type: 'medical' as const, start: 18 * 60 + 30, end: 20 * 60 + 5, milesTenths: 260 };
    const r = runPreview(s, LKS, SAMPLE_HOLIDAYS, 'Lakeside')!;
    expect(r.total).toBe('$144.20');
    expect(r.lines).toEqual(['2.0 h × $70.00 = $140.00', '+ mileage $4.20']);
    expect(r.explanation.rows.length).toBeGreaterThan(2);
  });

  it('cancellation at exactly 48 h is not billable; 18 h → 100% (L5 $120.00)', () => {
    const base = { ...initialPreview('2026-11-25', LKS), type: 'medical' as const, start: 9 * 60, end: 11 * 60, outcome: 'cancelled' as const };
    const free = runPreview({ ...base, date: '2026-11-27', noticeHours: 48 }, LKS, SAMPLE_HOLIDAYS, 'Lakeside')!;
    expect(free.billing.billable).toBe(false);
    expect(free.lines).toEqual(['Not billable — this notice pays 0%']);
    expect(runPreview({ ...base, noticeHours: 18 }, LKS, SAMPLE_HOLIDAYS, 'Lakeside')!.total).toBe('$120.00');
  });

  it('an end before the start ends the next day', () => {
    const job = previewJob({ ...initialPreview('2026-12-02', LKS), start: 22 * 60, end: 2 * 60 });
    expect(job.bookedEnd).toBe('2026-12-03T02:00');
  });
});

describe('S-08 list and S-09 / S-10 writes', () => {
  it('lists active and archived agencies / employers with the one-line summary', () => {
    const db = makeTestDb();
    loadSampleData(deps(db));
    let l = agencyList(db);
    expect(l.agencies.map((r) => r.summary)).toEqual([
      '$48/h · 1 h min · Twice a month, Net 30',
      '$55/h · 2 h min · Every 2 weeks, Net 30',
      '$75/h · 2 h min · Monthly, Net 15',
    ]);
    expect(l.w2.map((w) => w.name)).toEqual(['SignLink VRS']);
    setAgencyArchived(deps(db), l.agencies[0].agency.id, true);
    l = agencyList(db);
    expect(l.agencies).toHaveLength(2);
    expect(l.archivedAgencies.map((r) => r.agency.name)).toEqual(['Bridge Access Network']);
  });

  it('creates, edits (Recalculate count only when jobs sit on drafts) and deletes only without jobs', () => {
    const db = makeTestDb();
    const d = withName(newAgencyDraft('2026-12-02', []), 'River Valley');
    const id = saveAgency(deps(db), null, { ...d, fields: { ...d.fields, billingEmail: ' pay@rv.example ' } });
    const saved = getAgencyWithRules(db, id)!;
    expect(saved.billingEmail).toBe('pay@rv.example');
    expect(saved.rules.billing.prefix).toBe('RIV-');
    expect(jobsToRecalculate(deps(db), id)).toBe(0);
    const edit = draftFromAgency(saved, saved.rules);
    saveAgency(deps(db), id, { ...edit, rules: { ...edit.rules, baseRateCents: 6000 } });
    expect(getRateProfile(db, id).baseRateCents).toBe(6000);
    expect(hasJobs(deps(db), id)).toBe(false);
    expect(removeAgency(deps(db), id)).toBe(true);

    loadSampleData(deps(db));
    const lakeside = agencyList(db).agencies.find((r) => r.agency.name === 'Lakeside Interpreting')!.agency.id;
    expect(jobsToRecalculate(deps(db), lakeside)).toBeGreaterThan(0);
    expect(removeAgency(deps(db), lakeside)).toBe(false);
  });

  it('W-2 employer: create, edit, delete', () => {
    const db = makeTestDb();
    const id = saveW2(deps(db), null, { name: ' School ', color: 'green', wageCents: 3000, note: '' });
    expect(getW2Source(db, id)).toMatchObject({ name: 'School', wageCents: 3000, note: null });
    saveW2(deps(db), id, { name: 'School', color: 'green', wageCents: 3100, note: 'Fridays' });
    expect(getW2Source(db, id)?.wageCents).toBe(3100);
    expect(removeW2(deps(db), id)).toBe(true);
    createAgency(db, { name: 'X', color: 'blue' }, LKS);
  });
});
