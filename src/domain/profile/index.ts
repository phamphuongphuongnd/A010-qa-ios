import { mondayOf } from '../periods/periods';
import { addDays, dayOfWeek, daysInMonth } from '../time';
import type { LocalDate, RateProfile } from '../types';

/** "LAK-" from "Lakeside Interpreting": first 3 letters of the name, upper case, + "-" (§5.1). */
export function defaultPrefix(agencyName: string): string {
  const letters = agencyName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
  return letters ? `${letters}-` : 'INV-';
}

/** A new Agency's Rate profile (§5.1). Disabled surcharges / travel keep sensible amounts for when they are switched on. */
export function defaultRateProfile(agencyName: string, today: LocalDate): RateProfile {
  return {
    version: 1,
    baseRateCents: 5000,
    typeRatesCents: {},
    teamRateCents: null,
    minimumMinutes: 120,
    vriMinimumMinutes: null,
    roundingMinutes: 15,
    earlyFinish: 'actual',
    afterHours: { enabled: false, amount: { unit: 'per_hour', cents: 1000 }, fromMinute: 18 * 60, toMinute: 7 * 60, appliesTo: 'whole_job' },
    weekendHoliday: { enabled: false, amount: { unit: 'per_hour', cents: 1000 } },
    shortNotice: { enabled: false, amount: { unit: 'per_hour', cents: 1000 }, underHours: 24 },
    cancellationTiers: [
      { minNoticeHours: 48, percent: 0 },
      { minNoticeHours: 0, percent: 100 },
    ],
    cancellationClock: 'calendar',
    noShowPercent: 100,
    payTravelOnLateCancel: false,
    mileage: { enabled: false, perMileCents: 70, freeMiles: 0, entry: 'round_trip' },
    travelCountsTowardMinimum: false,
    travelTime: { enabled: false, freeMinutes: 0, roundingMinutes: 0, pay: { unit: 'percent_of_rate', percent: 50 } },
    reimburseParkingTollsByDefault: false,
    billing: {
      cycle: { kind: 'biweekly', anchorDate: mondayOf(today) },
      netDays: 30,
      paySchedule: { kind: 'net' },
      submitWithinDays: null,
      prefix: defaultPrefix(agencyName),
      nextNumber: 1,
      defaultNote: '',
      remindAtPeriodEnd: true,
    },
  };
}

/** Default of an Expense's "Agency reimburses" switch (§3.7): parking & tolls follow the profile, others start off. */
export function defaultReimbursable(kind: string, profile: RateProfile): boolean {
  return (kind === 'parking' || kind === 'tolls') && profile.reimburseParkingTollsByDefault;
}

function nthWeekday(year: number, month: number, weekday: number, n: number): LocalDate {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const offset = (weekday - dayOfWeek(first) + 7) % 7;
  return addDays(first, offset + (n - 1) * 7);
}

function lastWeekday(year: number, month: number, weekday: number): LocalDate {
  const last = `${year}-${String(month).padStart(2, '0')}-${daysInMonth(year, month)}`;
  return addDays(last, -((dayOfWeek(last) - weekday + 7) % 7));
}

/** The 11 US federal holidays of a year (S-21), on their calendar dates (not the observed weekday). */
export function usFederalHolidays(year: number): { date: LocalDate; name: string }[] {
  const y = String(year);
  return [
    { date: `${y}-01-01`, name: "New Year's Day" },
    { date: nthWeekday(year, 1, 1, 3), name: 'Martin Luther King Jr. Day' },
    { date: nthWeekday(year, 2, 1, 3), name: "Washington's Birthday" },
    { date: lastWeekday(year, 5, 1), name: 'Memorial Day' },
    { date: `${y}-06-19`, name: 'Juneteenth' },
    { date: `${y}-07-04`, name: 'Independence Day' },
    { date: nthWeekday(year, 9, 1, 1), name: 'Labor Day' },
    { date: nthWeekday(year, 10, 1, 2), name: 'Columbus Day' },
    { date: `${y}-11-11`, name: 'Veterans Day' },
    { date: nthWeekday(year, 11, 4, 4), name: 'Thanksgiving Day' },
    { date: `${y}-12-25`, name: 'Christmas Day' },
  ];
}
