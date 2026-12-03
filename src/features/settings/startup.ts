/**
 * App start work owned by S1 (coordinator plug-in: call `useAppStartup(dbState === 'ready')` in app/_layout.tsx): US
 * federal holidays of last / this / next year (S-21 list, Weekend / holiday surcharge), the weekly backup task
 * registration (+ run-on-return fallback) and an automatic backup when it is due.
 */
import { useEffect } from 'react';

import { backupActions } from '@/backup';
import { registerBackupTask } from '@/backup/backgroundTask';
import { db, markTablesChanged } from '@/db';
import { ensureFederalHolidays } from '@/db/repos/holidays';
import type { AppDb } from '@/db/types';

/** Years whose federal holidays must exist on `now`'s date. */
export const holidayYears = (now: Date) => [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

/** Pure part (tested): adds missing holidays, never re-enables one the user turned off. Returns how many were added. */
export function runStartupData(d: AppDb, now: Date): number {
  return ensureFederalHolidays(d, holidayYears(now));
}

/** Backup task registration + automatic backup wait this long after the start (the first screen comes first). */
export const STARTUP_LATER_MS = 3000;

/** Runs once the database is migrated (never before: it writes). */
export function useAppStartup(dbReady: boolean): void {
  useEffect(() => {
    if (!dbReady) return;
    try {
      // perf2: only when holidays were added — a change re-renders Today (amounts use holidays) right after its
      // first frame, on every start.
      if (runStartupData(db, new Date()) > 0) markTablesChanged(['holidays']);
    } catch {
      // Holidays are a convenience; never block the app start.
    }
    // perf2: not needed for the first screen — after the cold start has settled.
    const id = setTimeout(() => {
      registerBackupTask();
      backupActions.runAutoIfDue().catch(() => {});
    }, STARTUP_LATER_MS);
    return () => clearTimeout(id);
  }, [dbReady]);
}
