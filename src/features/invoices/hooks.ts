/** Hooks shared by the S3 screens. */
import { useDeferredValue } from 'react';

import { localDateOf } from '@/services/time';
import { useClock } from '@/services/clock';

/** The phone's local date, refreshed every minute and when the app comes back (overdue / ready change at midnight). */
export function useToday(): string {
  return localDateOf(useClock());
}

/** The first `limit` lines of grouped invoice lines (groups past the cut dropped, the cut group shortened). */
export function firstLines<G extends { lines: readonly unknown[] }>(groups: readonly G[], limit: number): G[] {
  const out: G[] = [];
  let left = limit;
  for (const g of groups) {
    if (left <= 0) break;
    out.push(g.lines.length <= left ? g : { ...g, lines: g.lines.slice(0, left) });
    left -= g.lines.length;
  }
  return out;
}

/**
 * Long invoices draw in two steps: the first screenful of lines with the screen, the rest in a background render React
 * may interrupt (a 110-line invoice took 1–2 s to open on a Galaxy A13, qa/perf/2026-12-02-a13-release.md).
 */
export function useProgressiveGroups<G extends { lines: readonly unknown[] }>(groups: readonly G[], first = 12): readonly G[] {
  return useDeferredValue(groups, firstLines(groups, first));
}
