/** S-09d Cancellation tiers editing (longest notice first; the last tier is always "Less than … h", 0 h). */
import type { CancellationTier } from '@/domain/types';

import { MAX_TIERS } from './validate';

/** "+ Add tier": a new band just above the last one, at half the notice of the shortest band (24 h when none). */
export function addTier(tiers: readonly CancellationTier[]): CancellationTier[] {
  if (tiers.length >= MAX_TIERS) return [...tiers];
  const head = tiers.slice(0, -1);
  const last = tiers[tiers.length - 1] ?? { minNoticeHours: 0, percent: 100 };
  const shortest = head[head.length - 1]?.minNoticeHours;
  const hours = shortest ? Math.max(1, Math.floor(shortest / 2)) : 24;
  const percent = head.length ? Math.round((head[head.length - 1].percent + last.percent) / 2) : 0;
  return [...head, { minNoticeHours: hours, percent }, { ...last, minNoticeHours: 0 }];
}

/** Removes a band (never the last "Less than" one). */
export function removeTier(tiers: readonly CancellationTier[], index: number): CancellationTier[] {
  if (index >= tiers.length - 1) return [...tiers];
  return tiers.filter((_, i) => i !== index);
}

export function setTier(tiers: readonly CancellationTier[], index: number, patch: Partial<CancellationTier>): CancellationTier[] {
  return tiers.map((tier, i) => (i === index ? { ...tier, ...patch, minNoticeHours: i === tiers.length - 1 ? 0 : (patch.minNoticeHours ?? tier.minNoticeHours) } : tier));
}

/** Hours shown in the last band's "Less than … h" (the band above it), or null when it is the only band. */
export const lastBandHours = (tiers: readonly CancellationTier[]) => (tiers.length > 1 ? tiers[tiers.length - 2].minNoticeHours : null);
