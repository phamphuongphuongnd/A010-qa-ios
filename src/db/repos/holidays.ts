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

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
/** n-th (1-based) weekday (0 = Sun) of a month; n = -1 → last. */
function nthWeekday(y: number, m: number, weekday: number, n: number): string {
  if (n > 0) {
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    return ymd(y, m, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7);
  }
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = new Date(Date.UTC(y, m - 1, lastDay)).getUTCDay();
  return ymd(y, m, lastDay - ((last - weekday + 7) % 7));
}

/** US federal holidays of a year, on their actual dates (not the observed weekday). */
export function usFederalHolidays(year: number): { date: LocalDate; name: string }[] {
  return [
    { date: ymd(year, 1, 1), name: "New Year's Day" },
    { date: nthWeekday(year, 1, 1, 3), name: 'Martin Luther King Jr. Day' },
    { date: nthWeekday(year, 2, 1, 3), name: "Presidents' Day" },
    { date: nthWeekday(year, 5, 1, -1), name: 'Memorial Day' },
    { date: ymd(year, 6, 19), name: 'Juneteenth' },
    { date: ymd(year, 7, 4), name: 'Independence Day' },
    { date: nthWeekday(year, 9, 1, 1), name: 'Labor Day' },
    { date: nthWeekday(year, 10, 1, 2), name: 'Columbus Day' },
    { date: ymd(year, 11, 11), name: 'Veterans Day' },
    { date: nthWeekday(year, 11, 4, 4), name: 'Thanksgiving' },
    { date: ymd(year, 12, 25), name: 'Christmas Day' },
  ];
}

/** Adds the federal holidays of these years that are missing (never re-enables one the user turned off). */
export function ensureFederalHolidays(db: AppDb, years: number[]): void {
  for (const y of years) {
    for (const h of usFederalHolidays(y)) {
      db.insert(holidays).values({ date: h.date, name: h.name, enabled: true }).onConflictDoNothing().run();
    }
  }
}
