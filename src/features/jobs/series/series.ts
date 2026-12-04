/**
 * Recurring jobs (S-03 "Repeat", product.md): the pure part. A rule — start date, weekdays, every 1 or 2 weeks, an end
 * (a date or a number of jobs), skip holidays — becomes the list of dates of a series. Each date then becomes an ordinary
 * independent Upcoming job (services/jobSeries.ts); nothing here knows about the database. Date math on strings only.
 */
import { addDays, daysBetween, dayOfWeek, type LocalDate } from '@/domain';

import { MAX_SERIES_JOBS } from '@/services/jobSeries';

/** A series never holds more jobs than this; the rest is cut and the screen says so. */
export { MAX_SERIES_JOBS };
/** Never look further ahead than this many days from the start (a rule whose end is years away stops at the cap anyway). */
const MAX_SCAN_DAYS = 2000;

export type SeriesEnd = { kind: 'until'; date: LocalDate } | { kind: 'count'; n: number };

export interface SeriesRule {
  startDate: LocalDate;
  /** 0 = Sunday … 6 = Saturday. Omitted → the weekday of `startDate`; an empty list is an error. */
  weekdays?: readonly number[];
  everyWeeks: 1 | 2;
  end: SeriesEnd;
  /** Leave out the dates in the (enabled) holiday set. */
  skipHolidays: boolean;
}

/** i18n keys of jobs:repeat.errors. */
export type SeriesError = 'noWeekday' | 'endBeforeStart' | 'badCount' | 'noDates';

export interface SeriesResult {
  /** Sorted, each on or after `startDate`; empty exactly when there is an `error`. */
  dates: LocalDate[];
  /** More dates fit the rule than MAX_SERIES_JOBS — the list stops at the cap. */
  truncated: boolean;
  /** How many matching dates were left out because they are holidays. */
  skippedHolidays: number;
  error: SeriesError | null;
}

const fail = (error: SeriesError): SeriesResult => ({ dates: [], truncated: false, skippedHolidays: 0, error });

/** Monday of the week (Mon–Sun) that holds `date`. */
const mondayOf = (date: LocalDate): LocalDate => addDays(date, -((dayOfWeek(date) + 6) % 7));

/**
 * The dates of the series, oldest first. Weeks are counted Monday–Sunday from the week of the first matching date, so
 * "every 2 weeks" on Mon + Wed is Mon/Wed of week 0, week 2, week 4… A start date that is not on a chosen weekday just
 * begins on the next chosen one.
 */
export function generateSeriesDates(rule: SeriesRule, holidays: ReadonlySet<LocalDate> = new Set()): SeriesResult {
  const days = new Set(rule.weekdays ?? [dayOfWeek(rule.startDate)]);
  for (const d of days) if (!Number.isInteger(d) || d < 0 || d > 6) days.delete(d);
  if (days.size === 0) return fail('noWeekday');

  const { end } = rule;
  if (end.kind === 'until' && daysBetween(rule.startDate, end.date) < 0) return fail('endBeforeStart');
  if (end.kind === 'count' && (!Number.isInteger(end.n) || end.n < 1)) return fail('badCount');

  const wanted = end.kind === 'count' ? Math.min(end.n, MAX_SERIES_JOBS) : MAX_SERIES_JOBS;
  const last = end.kind === 'until' ? Math.min(daysBetween(rule.startDate, end.date), MAX_SCAN_DAYS) : MAX_SCAN_DAYS;

  // Week 0 = the week of the first chosen weekday on or after the start date.
  let anchor = rule.startDate;
  while (!days.has(dayOfWeek(anchor))) anchor = addDays(anchor, 1);
  const week0 = mondayOf(anchor);

  const dates: LocalDate[] = [];
  let skipped = 0;
  let truncated = end.kind === 'count' && end.n > MAX_SERIES_JOBS;
  for (let i = daysBetween(rule.startDate, anchor); i <= last; i++) {
    const date = addDays(rule.startDate, i);
    if (!days.has(dayOfWeek(date))) continue;
    if (Math.floor(daysBetween(week0, date) / 7) % rule.everyWeeks !== 0) continue;
    if (rule.skipHolidays && holidays.has(date)) {
      skipped++;
      continue;
    }
    if (dates.length === wanted) {
      truncated = true; // a further date exists beyond the cap
      break;
    }
    dates.push(date);
    if (end.kind === 'count' && dates.length === wanted) break;
  }
  if (dates.length === 0) return { ...fail('noDates'), skippedHolidays: skipped };
  return { dates, truncated, skippedHolidays: skipped, error: null };
}

/**
 * What the "Repeat" section holds while the form is open. A `null` weekday list / until date follows the form's Date
 * (the weekday of the date; 12 weeks after it), so changing the Date moves the series until the user picks their own.
 */
export interface RepeatState {
  weekdays: number[] | null;
  everyWeeks: 1 | 2;
  endKind: SeriesEnd['kind'];
  until: LocalDate | null;
  count: number;
  skipHolidays: boolean;
}

export const DEFAULT_REPEAT: RepeatState = { weekdays: null, everyWeeks: 1, endKind: 'until', until: null, count: 10, skipHolidays: true };
/** Default last day: 12 weeks after the first (a semester is a little longer; the user picks the real end). */
export const DEFAULT_REPEAT_DAYS = 83;

/** The rule of the form's Date + the section's state. */
export function ruleOf(state: RepeatState, startDate: LocalDate): SeriesRule {
  return {
    startDate,
    ...(state.weekdays ? { weekdays: state.weekdays } : {}),
    everyWeeks: state.everyWeeks,
    end: state.endKind === 'count' ? { kind: 'count', n: state.count } : { kind: 'until', date: state.until ?? addDays(startDate, DEFAULT_REPEAT_DAYS) },
    skipHolidays: state.skipHolidays,
  };
}

export const seriesOf = (state: RepeatState, startDate: LocalDate, holidays: ReadonlySet<LocalDate>): SeriesResult =>
  generateSeriesDates(ruleOf(state, startDate), holidays);
