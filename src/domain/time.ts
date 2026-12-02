import type { LocalDate, LocalDateTime, Minutes } from './types';

/**
 * Wall-clock arithmetic on `YYYY-MM-DD` / `YYYY-MM-DDTHH:mm` strings. Everything is computed in a zone-less calendar
 * (UTC math on local values), so a DST change never moves a Job by an hour (product.md §3.1: time zone = device time).
 */

export const MINUTES_PER_DAY = 1440;
/** Longest Job accepted (§3.1: "Job dài > 16 giờ → lỗi"). */
export const MAX_JOB_MINUTES = 16 * 60;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function dayNumber(y: number, m: number, d: number): number {
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Days since 1970-01-01 of a calendar date. Throws on a malformed or impossible date. */
export function toDayNumber(date: LocalDate): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`Invalid date: ${date}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const n = dayNumber(y, mo, d);
  if (fromDayNumber(n) !== date) throw new Error(`Invalid date: ${date}`);
  return n;
}

export function fromDayNumber(n: number): LocalDate {
  const dt = new Date(n * 86_400_000);
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Minutes since 1970-01-01T00:00 of a wall-clock time. Throws on a malformed value. */
export function toAbsMinutes(dt: LocalDateTime): number {
  const m = DATETIME_RE.exec(dt);
  if (!m) throw new Error(`Invalid date-time: ${dt}`);
  const h = Number(m[4]);
  const min = Number(m[5]);
  if (h > 23 || min > 59) throw new Error(`Invalid date-time: ${dt}`);
  return toDayNumber(`${m[1]}-${m[2]}-${m[3]}`) * MINUTES_PER_DAY + h * 60 + min;
}

export function fromAbsMinutes(abs: number): LocalDateTime {
  const day = Math.floor(abs / MINUTES_PER_DAY);
  const mod = abs - day * MINUTES_PER_DAY;
  return `${fromDayNumber(day)}T${String(Math.floor(mod / 60)).padStart(2, '0')}:${String(mod % 60).padStart(2, '0')}`;
}

export function dateOf(dt: LocalDateTime): LocalDate {
  return dt.slice(0, 10);
}

/** Minutes after midnight (0–1439). */
export function minuteOfDay(dt: LocalDateTime): number {
  const abs = toAbsMinutes(dt);
  return ((abs % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromDayNumber(toDayNumber(date) + days);
}

/** b − a in days. */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  return toDayNumber(b) - toDayNumber(a);
}

/** 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(date: LocalDate): number {
  return (((toDayNumber(date) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Length of a Job in minutes. An end earlier than the start means the Job ends the next day (§3.1, "(+1 day)").
 * Throws a RangeError for a Job longer than 16 hours.
 */
export function spanMinutes(start: LocalDateTime, end: LocalDateTime): Minutes {
  let diff = toAbsMinutes(end) - toAbsMinutes(start);
  if (diff < 0) diff += MINUTES_PER_DAY;
  if (diff < 0 || diff > MAX_JOB_MINUTES) throw new RangeError('A job can be at most 16 hours long');
  return diff;
}

/** true when the Job ends on a later calendar day than it starts (UI label "(+1 day)"). */
export function endsNextDay(start: LocalDateTime, end: LocalDateTime): boolean {
  return Math.floor((toAbsMinutes(start) + spanMinutes(start, end)) / MINUTES_PER_DAY) > Math.floor(toAbsMinutes(start) / MINUTES_PER_DAY);
}

// ---------- English formatting (US) ----------

/** "1 h 10 min", "2 h", "45 min", "0 min". */
export function formatDuration(minutes: Minutes): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Billable hours: "2.0 h", "1.5 h", "1.25 h", "1.17 h" (one decimal minimum, two at most). */
export function formatHours(minutes: Minutes): string {
  const h = minutes / 60;
  const two = h.toFixed(2);
  return `${two.endsWith('0') ? h.toFixed(1) : two} h`;
}

/** Minutes after midnight → "9:00 AM", "6:30 PM", "12:00 PM". */
export function formatClock(minuteOfDayValue: number, withMinutes = true): string {
  const mod = ((minuteOfDayValue % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h24 = Math.floor(mod / 60);
  const m = mod % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const ap = h24 < 12 ? 'AM' : 'PM';
  return !withMinutes && m === 0 ? `${h12} ${ap}` : `${h12}:${String(m).padStart(2, '0')} ${ap}`;
}

/** "9:00–10:10 AM", "11:30 AM–1:10 PM", "10:00 PM–2:00 AM (+1 day)". */
export function formatTimeRange(start: LocalDateTime, end: LocalDateTime): string {
  const s = minuteOfDay(start);
  const e = minuteOfDay(end);
  const a = formatClock(s);
  const b = formatClock(e);
  const sameHalf = (s < 720) === (e < 720) && !endsNextDay(start, end);
  const range = sameHalf ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`;
  return endsNextDay(start, end) ? `${range} (+1 day)` : range;
}

/** "6 PM–7 AM", "6:30 PM–8 AM" (After-hours window). */
export function formatWindow(fromMinute: number, toMinute: number): string {
  return `${formatClock(fromMinute, false)}–${formatClock(toMinute, false)}`;
}

/** "Nov 17". */
export function formatShortDate(date: LocalDate): string {
  const [, m, d] = date.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

/** "Tue, Nov 17". */
export function formatDayDate(date: LocalDate): string {
  return `${WEEKDAYS[dayOfWeek(date)]}, ${formatShortDate(date)}`;
}

/** "Nov 17, 2026". */
export function formatLongDate(date: LocalDate): string {
  return `${formatShortDate(date)}, ${date.slice(0, 4)}`;
}

/** Billing period label: "Nov 16–29, 2026", "Nov 30–Dec 13, 2026", "Dec 28, 2026–Jan 10, 2027", "Nov 17, 2026". */
export function formatPeriod(start: LocalDate, end: LocalDate): string {
  const [ys, ms, ds] = start.split('-').map(Number);
  const [ye, me, de] = end.split('-').map(Number);
  if (start === end) return formatLongDate(start);
  if (ys !== ye) return `${formatLongDate(start)}–${formatLongDate(end)}`;
  if (ms !== me) return `${MONTHS[ms - 1]} ${ds}–${MONTHS[me - 1]} ${de}, ${ys}`;
  return `${MONTHS[ms - 1]} ${ds}–${de}, ${ys}`;
}
