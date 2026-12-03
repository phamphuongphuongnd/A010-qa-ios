/**
 * Reading a stored Rate profile without zod (perf3). Every write goes through the full zod check (`parseRateProfile`
 * in ./rules.ts: agency save, and a restore checks every profile before its commit), so the stored JSON is already the
 * validated shape: a read only upgrades old versions and checks it is that kind of object. The first zod use of a
 * session (module + schema + first parse) sat inside Today's first frame on a Galaxy A13.
 */
import type { RateProfile } from '@/domain/types';

/** Stored JSON of any known version → the current shape. */
export function upgradeRules(raw: unknown): unknown {
  return raw;
}

/** The stored text of a validated profile → RateProfile; throws on something that is not one. */
export function readStoredRateProfile(text: string): RateProfile {
  const v = upgradeRules(JSON.parse(text)) as Partial<RateProfile> | null;
  if (!v || typeof v !== 'object' || v.version !== 1 || typeof v.baseRateCents !== 'number' || !v.billing || !Array.isArray(v.cancellationTiers)) {
    throw new Error('Stored rate profile is not a version 1 profile');
  }
  return v as RateProfile;
}
