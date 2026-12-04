/**
 * Reading a stored Rate profile without zod (perf3). Every write goes through the full zod check (`parseRateProfile`
 * in ./rules.ts: agency save, and a restore checks every profile before its commit), so the stored JSON is already the
 * validated shape: a read only upgrades old versions and checks it is that kind of object. The first zod use of a
 * session (module + schema + first parse) sat inside Today's first frame on a Galaxy A13.
 */
import type { RateProfile } from '@/domain/types';

/** Stored JSON of any known version → the current shape. */
export function upgradeRules(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const v = raw as Record<string, unknown>;
  // Fields added after the first stored profiles (2026-12-04): a profile or Rule snapshot without them keeps today's behaviour.
  const travel = v.travelTime as Record<string, unknown> | undefined;
  const billing = v.billing as Record<string, unknown> | undefined;
  const missing =
    (billing && (billing.paySchedule === undefined || billing.submitWithinDays === undefined)) ||
    v.vriMinimumMinutes === undefined ||
    v.earlyFinish === undefined ||
    v.cancellationClock === undefined ||
    v.travelCountsTowardMinimum === undefined ||
    (travel && travel.roundingMinutes === undefined);
  if (!missing) return raw;
  return {
    ...v,
    vriMinimumMinutes: v.vriMinimumMinutes ?? null,
    earlyFinish: v.earlyFinish ?? 'actual',
    cancellationClock: v.cancellationClock ?? 'calendar',
    travelCountsTowardMinimum: v.travelCountsTowardMinimum ?? false,
    ...(travel ? { travelTime: { ...travel, roundingMinutes: travel.roundingMinutes ?? 0 } } : {}),
    ...(billing ? { billing: { ...billing, paySchedule: billing.paySchedule ?? { kind: 'net' }, submitWithinDays: billing.submitWithinDays ?? null } } : {}),
  };
}

/** The stored text of a validated profile → RateProfile; throws on something that is not one. */
export function readStoredRateProfile(text: string): RateProfile {
  const v = upgradeRules(JSON.parse(text)) as Partial<RateProfile> | null;
  if (!v || typeof v !== 'object' || v.version !== 1 || typeof v.baseRateCents !== 'number' || !v.billing || !Array.isArray(v.cancellationTiers)) {
    throw new Error('Stored rate profile is not a version 1 profile');
  }
  return v as RateProfile;
}
