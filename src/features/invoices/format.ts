/**
 * Small display helpers shared by the S3 screens, the PDF, the CSV and the notifications (pure — no DB, no React).
 */
import { formatPeriod, formatShortDate } from '@/domain/time';
import type { LocalDate } from '@/domain/types';

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function lastDayOfMonth(date: LocalDate): number {
  const [y, m] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** True when the period is exactly one calendar month (Monthly cycle). */
export function isWholeMonth(start: LocalDate, end: LocalDate): boolean {
  return start.slice(0, 7) === end.slice(0, 7) && start.endsWith('-01') && Number(end.slice(8)) === lastDayOfMonth(end);
}

/** S-11 row: "Nov 2–15", "Nov 30–Dec 13", "Oct 2026" (whole month), "Dec 28, 2026–Jan 10, 2027". */
export function periodShort(start: LocalDate, end: LocalDate): string {
  if (isWholeMonth(start, end)) return `${MONTHS_SHORT[Number(start.slice(5, 7)) - 1]} ${start.slice(0, 4)}`;
  if (start === end) return formatShortDate(start);
  const long = formatPeriod(start, end);
  return start.slice(0, 4) === end.slice(0, 4) ? long.replace(/, \d{4}$/, '') : long;
}

/** S-12 / PDF: "Nov 16–29, 2026", "October 2026" (whole month). */
export function periodLong(start: LocalDate, end: LocalDate): string {
  if (isWholeMonth(start, end)) return `${MONTHS_LONG[Number(start.slice(5, 7)) - 1]} ${start.slice(0, 4)}`;
  return formatPeriod(start, end);
}

/** "November 2026". */
export function monthLong(month: string): string {
  return `${MONTHS_LONG[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
}

/** Single-letter month initials for the S-16 chart. */
export const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/**
 * Short agency name for sentences and notifications ("Lakeside Interpreting" → "Lakeside", "Bridge Access Network" →
 * "Bridge"): the first word. product.md §6 writes "Bridge Access" once; one rule everywhere is simpler to read.
 */
export function agencyShortName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return first || name;
}

/** "2.00" — PDF Hours column. */
export function hoursDecimal(minutes: number): string {
  return (minutes / 60).toFixed(2);
}

/** Money for CSV: "120.00" (no "$", no grouping). */
export function csvMoney(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  return `${neg ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Hour of a "YYYY-MM-DD" + minute of day as a local Date (notifications). */
export function localDateAt(date: LocalDate, minuteOfDay: number): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
}
