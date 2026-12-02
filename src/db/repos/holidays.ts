import { usFederalHolidays } from '@/domain/profile';
import { asc, eq } from 'drizzle-orm';

import type { LocalDate } from '@/domain/types';

import { holidays } from '../schema';
import type { AppDb, Holiday } from '../types';

export function listHolidays(db: AppDb): Holiday[] {
  return db.select().from(holidays).orderBy(asc(holidays.date)).all();
}

/** What the billing engine gets as `ctx.holidays`: enabled dates only. */
export function enabledHolidaySet(db: AppDb): ReadonlySet<LocalDate> {
  return new Set(
    db
      .select({ d: holidays.date })
      .from(holidays)
      .where(eq(holidays.enabled, true))
      .all()
      .map((r) => r.d),
  );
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

/** Adds the federal holidays of these years that are missing (never re-enables one the user turned off). */
export function ensureFederalHolidays(db: AppDb, years: number[]): void {
  for (const y of years) {
    for (const h of usFederalHolidays(y)) {
      db.insert(holidays).values({ date: h.date, name: h.name, enabled: true }).onConflictDoNothing().run();
    }
  }
}
