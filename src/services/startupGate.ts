/**
 * perf4: "the first screen has settled" — work the first screen does not need (reminder wiring, notification channel,
 * federal holidays check) waits for it instead of running in the effects of the first commit, where it pushed back
 * the rest of Today on a Galaxy A13. Today calls `firstScreenSettled()` once its below-the-fold part is drawn; the root
 * layout calls it after FALLBACK_MS anyway (another first screen: onboarding, a deep link).
 */
import { perfMark } from '@/perf/marks';

export const FALLBACK_MS = 2000;

let settled = false;
const waiting: (() => void)[] = [];

export function firstScreenSettled(): void {
  if (settled) return;
  settled = true;
  perfMark('settled');
  for (const fn of waiting.splice(0)) {
    try {
      fn();
    } catch {
      // Each job handles its own errors; one failing never blocks the others.
    }
  }
}

/** Runs `fn` once the first screen has settled (now when it already has). Returns a cancel function. */
export function afterFirstScreen(fn: () => void): () => void {
  if (settled) {
    fn();
    return () => {};
  }
  waiting.push(fn);
  return () => {
    const i = waiting.indexOf(fn);
    if (i >= 0) waiting.splice(i, 1);
  };
}

/** Tests only. */
export function resetStartupGate(): void {
  settled = false;
  waiting.length = 0;
}
