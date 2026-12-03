import { usFederalHolidays } from '@/domain/profile';
import { asc, eq } from 'drizzle-orm';

import type { LocalDate } from '@/domain/types';

import { rawRows } from '../raw';
import { holidays } from '../schema';
import type { AppDb, Holiday } from '../types';

export function listHolidays(db: AppDb): Holiday[] {
  return db.select().from(holidays).orderBy(asc(holidays.date)).all();
}

/** What the billing engine gets as `ctx.holidays`: enabled dates only. */
export function enabledHolidaySet(db: AppDb): ReadonlySet<LocalDate> {
  return new Set(rawRows<{ date: LocalDate }>(db, 'select date from holidays where enabled = 1').map((r) => r.date));
}

/** S-21 "+ Add holiday" (a date already listed is renamed and enabled). */
export function addHoliday(db: AppDb, date: LocalDate, name: string): void {
  db.insert(holidays).values({ date, name, enabled: true }).onConflictDoUpdate({ target: holidays.date, set: { name, enabled: true } }).run();
}

export function setHolidayEnabled(db: AppDb, id: number, enabled: boolean): void {
  db.update(holidays).set({ enabled }).where(eq(holidays.id, id)).run();
}

export function deleteHoliday(db: AppDb, id: number): void {
  db.delete(holidays).where(eq(holidays.id, id)).run();
}

/** US federal holidays of a year — one source of truth in src/domain (1B). */
export { usFederalHolidays } from '@/domain/profile';

/**
 * Adds the federal holidays of these years that are missing (never re-enables one the user turned off). Returns how
 * many were added. perf2: runs at every app start — one read, and writes only when something is missing (it did 33
 * builder INSERTs per start on the A13).
 */
export function ensureFederalHolidays(db: AppDb, years: number[]): number {
  const have = new Set(rawRows<{ date: string }>(db, 'select date from holidays').map((r) => r.date));
  const missing = years.flatMap((y) => usFederalHolidays(y)).filter((h) => !have.has(h.date));
  if (!missing.length) return 0;
  db.transaction((tx) => {
    for (const h of missing) tx.insert(holidays).values({ date: h.date, name: h.name, enabled: true }).onConflictDoNothing().run();
  });
  return missing.length;
}
