import type { RateProfile } from '@/domain/types';

import { SAMPLE_AGENCIES } from '@/sample/sampleData';

import { defaultRateProfile, InvalidRateProfileError, parseRateProfile } from '../rules';

const LAKESIDE = SAMPLE_AGENCIES.lakeside.rules;

/** A deep copy of Lakeside with one part changed (as an untyped JSON blob, like a corrupted row). */
function broken(edit: (r: Record<string, any>) => void): unknown {
  const r = JSON.parse(JSON.stringify(LAKESIDE));
  edit(r);
  return r;
}

function issuesOf(raw: unknown): string[] {
  try {
    parseRateProfile(raw);
  } catch (e) {
    expect(e).toBeInstanceOf(InvalidRateProfileError);
    return (e as InvalidRateProfileError).issues.map((i) => `${i.path}: ${i.message}`);
  }
  throw new Error('expected the profile to be refused');
}

describe('Rate profile JSON (zod)', () => {
  it.each(Object.entries(SAMPLE_AGENCIES))('accepts the sample profile of %s unchanged', (_k, a) => {
    expect(parseRateProfile(JSON.parse(JSON.stringify(a.rules)))).toEqual(a.rules);
  });

  it('accepts the §5.1 defaults, with the prefix from the name', () => {
    const d = defaultRateProfile('Lakeside Interpreting', '2026-11-30');
    expect(parseRateProfile(d)).toEqual(d);
    expect(d.billing).toMatchObject({ prefix: 'LAK-', nextNumber: 1, netDays: 30, cycle: { kind: 'biweekly', anchorDate: '2026-11-30' } });
    expect(d.cancellationTiers).toEqual([
      { minNoticeHours: 48, percent: 0 },
      { minNoticeHours: 0, percent: 100 },
    ]);
  });

  it('accepts a per-mile rate with one decimal of a cent ($0.725/mi)', () => {
    const r: RateProfile = { ...LAKESIDE, mileage: { ...LAKESIDE.mileage, perMileCents: 72.5 } };
    expect(parseRateProfile(r).mileage.perMileCents).toBe(72.5);
    expect(issuesOf({ ...r, mileage: { ...r.mileage, perMileCents: 72.55 } })[0]).toMatch(/^mileage.perMileCents/);
  });

  it.each<[string, (r: Record<string, any>) => void, RegExp]>([
    ['an unknown version', (r) => (r.version = 2), /^version/],
    ['a $0 base rate', (r) => (r.baseRateCents = 0), /^baseRateCents/],
    ['fractional cents', (r) => (r.baseRateCents = 5500.5), /^baseRateCents/],
    ['an unknown assignment type', (r) => (r.typeRatesCents.court = 9000), /^typeRatesCents/],
    ['a 20-minute rounding increment', (r) => (r.roundingMinutes = 20), /^roundingMinutes/],
    ['a window minute past midnight', (r) => (r.afterHours.fromMinute = 1440), /^afterHours.fromMinute/],
    ['an unknown surcharge unit', (r) => (r.weekendHoliday.amount = { unit: 'flat', cents: 100 }), /^weekendHoliday.amount/],
    ['tiers not longest → shortest', (r) => (r.cancellationTiers = [{ minNoticeHours: 24, percent: 50 }, { minNoticeHours: 48, percent: 0 }, { minNoticeHours: 0, percent: 100 }]), /longest to shortest/],
    ['a last tier above 0 h', (r) => (r.cancellationTiers = [{ minNoticeHours: 48, percent: 0 }, { minNoticeHours: 24, percent: 100 }]), /last tier/],
    ['a percent above 100', (r) => (r.cancellationTiers[2].percent = 120), /^cancellationTiers.2.percent/],
    ['more than 4 tiers', (r) => (r.cancellationTiers = [72, 48, 24, 12, 0].map((h) => ({ minNoticeHours: h, percent: 50 }))), /^cancellationTiers/],
    ['a missing mileage block', (r) => delete r.mileage, /^mileage/],
    ['a bad anchor date', (r) => (r.billing.cycle = { kind: 'biweekly', anchorDate: 'Nov 2' }), /^billing.cycle.anchorDate/],
    ['an unknown cycle', (r) => (r.billing.cycle = { kind: 'quarterly' }), /^billing.cycle/],
    ['next number 0', (r) => (r.billing.nextNumber = 0), /^billing.nextNumber/],
  ])('refuses %s', (_name, edit, expected) => {
    expect(issuesOf(broken(edit)).some((m) => expected.test(m))).toBe(true);
  });

  it('refuses non-objects', () => {
    expect(() => parseRateProfile(null)).toThrow(InvalidRateProfileError);
    expect(() => parseRateProfile('{"version":1}')).toThrow(/Invalid rate profile/);
  });
});
