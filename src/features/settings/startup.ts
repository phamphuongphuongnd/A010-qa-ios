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

/** Pure part (tested): adds missing holidays, never re-enables one the user turned off. */
export function runStartupData(d: AppDb, now: Date): void {
  ensureFederalHolidays(d, holidayYears(now));
}

/** Runs once the database is migrated (never before: it writes). */
export function useAppStartup(dbReady: boolean): void {
  useEffect(() => {
    if (!dbReady) return;
    try {
      runStartupData(db, new Date());
      markTablesChanged(['holidays']);
    } catch {
      // Holidays are a convenience; never block the app start.
    }
    registerBackupTask();
    backupActions.runAutoIfDue().catch(() => {});
  }, [dbReady]);
}
