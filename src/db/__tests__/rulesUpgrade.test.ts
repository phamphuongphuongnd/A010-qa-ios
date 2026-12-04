/** @jest-environment node */
import { defaultRateProfile } from '@/domain/profile';

import { parseRateProfile } from '../rules';
import { readStoredRateProfile } from '../rulesRead';

/** A Rate profile (or Rule snapshot) stored before 2026-12-04 has none of the survey fields. */
function oldStoredJson(): string {
  const p = defaultRateProfile('Lakeside', '2026-11-02') as unknown as Record<string, unknown>;
  const rest = { ...p };
  for (const k of ['vriMinimumMinutes', 'earlyFinish', 'cancellationClock', 'travelCountsTowardMinimum']) delete rest[k];
  const travelOld = { ...(rest.travelTime as Record<string, unknown>) };
  delete travelOld.roundingMinutes;
  return JSON.stringify({ ...rest, travelTime: travelOld });
}

describe('profiles stored before the survey fields', () => {
  it('read as the behaviour they always had', () => {
    const p = readStoredRateProfile(oldStoredJson());
    expect(p).toMatchObject({ vriMinimumMinutes: null, earlyFinish: 'actual', cancellationClock: 'calendar', travelCountsTowardMinimum: false });
    expect(p.travelTime.roundingMinutes).toBe(0);
  });
  it('still validate (restore of an old backup)', () => {
    expect(() => parseRateProfile(JSON.parse(oldStoredJson()))).not.toThrow();
  });
  it('a new value is kept and validated', () => {
    const p = { ...defaultRateProfile('Lakeside', '2026-11-02'), earlyFinish: 'booked' as const };
    expect(parseRateProfile(p).earlyFinish).toBe('booked');
    expect(() => parseRateProfile({ ...p, earlyFinish: 'nope' })).toThrow();
  });
});
