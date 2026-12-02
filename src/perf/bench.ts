/**
 * Jest-only timing helpers for the large dataset (qa/perf). Not imported by app code.
 * Times are wall-clock on the dev machine (Node + better-sqlite3); the A13 (Hermes, release) is roughly 6–10× slower —
 * budgets are set so that a screen query stays well under 1 s on the phone.
 */
import type { AppDb } from '@/db/types';

export interface Timing {
  name: string;
  /** Median of the runs, ms. */
  ms: number;
  runs: number;
  budget: number;
  note?: string;
}

export const results: Timing[] = [];

/** Median wall time of `fn` (one warm-up run first: first-call JIT and statement compile are not what we measure). */
export function median(fn: () => unknown, runs = 5): number {
  fn();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)]!;
}

/** Runs `fn` inside a transaction that is rolled back, so a write can be timed again on the same data. */
export function rolledBack(db: AppDb, fn: (tx: AppDb) => unknown): void {
  try {
    db.transaction((tx) => {
      fn(tx as unknown as AppDb);
      throw ROLLBACK;
    });
  } catch (e) {
    if (e !== ROLLBACK) throw e;
  }
}
const ROLLBACK = new Error('rollback');

/** Records a timing; the test then expects `ms <= budget`. */
export function record(name: string, ms: number, budget: number, runs: number, note?: string): Timing {
  const t = { name, ms: Math.round(ms * 10) / 10, runs, budget, note };
  results.push(t);
  return t;
}

export function table(rows: readonly Timing[]): string {
  const lines = ['| Thao tác | ms (trung vị) | Ngân sách ms | Ghi chú |', '|---|---:|---:|---|'];
  for (const r of rows) lines.push(`| ${r.name} | ${r.ms} | ${Number.isFinite(r.budget) ? r.budget : '—'} | ${r.note ?? ''} |`);
  return lines.join('\n');
}
