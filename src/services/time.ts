/** Small wall-clock helpers on `LocalDate` / `LocalDateTime` strings (no zones — src/domain/types.ts). */
import type { LocalDate, LocalDateTime } from '@/domain/types';

const toMs = (dt: LocalDateTime) => Date.parse(`${dt.slice(0, 16)}:00Z`);

/** Minutes from `start` to `end`; an end written earlier than the start ends the next day (§3.1). */
export function spanMinutes(start: LocalDateTime, end: LocalDateTime): number {
  let m = Math.round((toMs(end) - toMs(start)) / 60000);
  if (m <= 0) m += 24 * 60;
  return m;
}

export const dateOf = (dt: LocalDateTime): LocalDate => dt.slice(0, 10);

const pad = (n: number) => String(n).padStart(2, '0');

/** The phone's local date of a JS Date. */
export function localDateOf(d: Date): LocalDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The phone's local wall-clock time of a JS Date. */
export function localDateTimeOf(d: Date): LocalDateTime {
  return `${localDateOf(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Cents of `minutes` at `centsPerHour`, rounded half-up (§3.1). */
export const centsFor = (minutes: number, centsPerHour: number) => Math.round((minutes * centsPerHour) / 60);
