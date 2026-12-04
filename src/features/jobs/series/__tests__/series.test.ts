/** Recurring jobs: the dates of a series (2026-12-07 is a Monday). */
import { dayOfWeek } from '@/domain';

import { DEFAULT_REPEAT, generateSeriesDates, MAX_SERIES_JOBS, seriesOf, type SeriesRule } from '../series';

const MON = 1;
const WED = 3;
const FRI = 5;
const ALL = [0, 1, 2, 3, 4, 5, 6];

const rule = (over: Partial<SeriesRule>): SeriesRule => ({
  startDate: '2026-12-07',
  everyWeeks: 1,
  end: { kind: 'count', n: 3 },
  skipHolidays: false,
  ...over,
});

describe('generateSeriesDates', () => {
  it('Mon + Wed weekly until a date (the end date is included)', () => {
    const r = generateSeriesDates(rule({ weekdays: [WED, MON], end: { kind: 'until', date: '2026-12-23' } }));
    expect(r.error).toBeNull();
    expect(r.truncated).toBe(false);
    expect(r.dates).toEqual(['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23']);
  });

  it('stops before an end date that is not on a chosen weekday', () => {
    const r = generateSeriesDates(rule({ weekdays: [MON], end: { kind: 'until', date: '2026-12-22' } }));
    expect(r.dates).toEqual(['2026-12-07', '2026-12-14', '2026-12-21']);
  });

  it('every 2 weeks, across the year end', () => {
    const r = generateSeriesDates(rule({ weekdays: [MON], everyWeeks: 2, end: { kind: 'until', date: '2027-01-20' } }));
    expect(r.dates).toEqual(['2026-12-07', '2026-12-21', '2027-01-04', '2027-01-18']);
  });

  it('every 2 weeks with two weekdays keeps both days of an "on" week', () => {
    const r = generateSeriesDates(rule({ weekdays: [MON, WED], everyWeeks: 2, end: { kind: 'count', n: 4 } }));
    expect(r.dates).toEqual(['2026-12-07', '2026-12-09', '2026-12-21', '2026-12-23']);
  });

  it('count n', () => {
    const r = generateSeriesDates(rule({ weekdays: [MON, WED], end: { kind: 'count', n: 5 } }));
    expect(r.dates).toEqual(['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16', '2026-12-21']);
    expect(r.truncated).toBe(false);
  });

  it('without weekdays: the weekday of the start date', () => {
    const r = generateSeriesDates(rule({ startDate: '2026-12-04', end: { kind: 'count', n: 3 } })); // a Friday
    expect(r.dates).toEqual(['2026-12-04', '2026-12-11', '2026-12-18']);
  });

  it('a start date not on a chosen weekday begins on the next chosen one', () => {
    const r = generateSeriesDates(rule({ startDate: '2026-12-04', weekdays: [MON], end: { kind: 'count', n: 2 } }));
    expect(r.dates).toEqual(['2026-12-07', '2026-12-14']);
  });

  it('every 2 weeks counts from the week of the first chosen day, not from the start date', () => {
    const r = generateSeriesDates(rule({ startDate: '2026-12-06', weekdays: [MON], everyWeeks: 2, end: { kind: 'count', n: 2 } })); // a Sunday
    expect(r.dates).toEqual(['2026-12-07', '2026-12-21']);
  });

  it('crosses a month end and a leap day', () => {
    const r = generateSeriesDates(rule({ startDate: '2028-02-23', weekdays: [WED], end: { kind: 'count', n: 3 } }));
    expect(r.dates).toEqual(['2028-02-23', '2028-03-01', '2028-03-08']);
    const leap = generateSeriesDates(rule({ startDate: '2028-02-27', weekdays: [MON, WED], end: { kind: 'count', n: 3 } }));
    expect(leap.dates).toEqual(['2028-02-28', '2028-03-01', '2028-03-06']);
  });

  describe('holidays', () => {
    const holidays = new Set(['2026-12-25', '2027-01-01']);

    it('skips the holidays of the set and still delivers n jobs', () => {
      const r = generateSeriesDates(rule({ startDate: '2026-12-18', weekdays: [FRI], end: { kind: 'count', n: 4 }, skipHolidays: true }), holidays);
      expect(r.dates).toEqual(['2026-12-18', '2027-01-08', '2027-01-15', '2027-01-22']);
      expect(r.skippedHolidays).toBe(2);
    });

    it('keeps them when the switch is off', () => {
      const r = generateSeriesDates(rule({ startDate: '2026-12-18', weekdays: [FRI], end: { kind: 'count', n: 4 } }), holidays);
      expect(r.dates).toEqual(['2026-12-18', '2026-12-25', '2027-01-01', '2027-01-08']);
      expect(r.skippedHolidays).toBe(0);
    });

    it('a series of only holidays is "no dates"', () => {
      const r = generateSeriesDates(
        rule({ startDate: '2026-12-25', weekdays: [FRI], end: { kind: 'until', date: '2026-12-25' }, skipHolidays: true }),
        holidays,
      );
      expect(r).toMatchObject({ dates: [], error: 'noDates', skippedHolidays: 1 });
    });
  });

  describe('the 60-job cap', () => {
    it('cuts a longer date range and says so', () => {
      const r = generateSeriesDates(rule({ weekdays: ALL, end: { kind: 'until', date: '2027-12-31' } }));
      expect(r.dates).toHaveLength(MAX_SERIES_JOBS);
      expect(r.truncated).toBe(true);
      expect(r.dates[0]).toBe('2026-12-07');
      expect(r.dates[59]).toBe('2027-02-04');
    });

    it('exactly 60 fit without a warning, 61 do not', () => {
      expect(generateSeriesDates(rule({ weekdays: ALL, end: { kind: 'until', date: '2027-02-04' } }))).toMatchObject({ truncated: false });
      expect(generateSeriesDates(rule({ weekdays: ALL, end: { kind: 'until', date: '2027-02-05' } }))).toMatchObject({ truncated: true });
    });

    it('count above 60 is cut to 60', () => {
      const r = generateSeriesDates(rule({ end: { kind: 'count', n: 70 } }));
      expect(r.dates).toHaveLength(60);
      expect(r.truncated).toBe(true);
      expect(generateSeriesDates(rule({ end: { kind: 'count', n: 60 } })).truncated).toBe(false);
    });
  });

  describe('invalid rules', () => {
    it('no weekday', () => {
      expect(generateSeriesDates(rule({ weekdays: [] }))).toMatchObject({ dates: [], error: 'noWeekday' });
      expect(generateSeriesDates(rule({ weekdays: [9, -1] }))).toMatchObject({ error: 'noWeekday' });
    });

    it('end before start', () => {
      expect(generateSeriesDates(rule({ end: { kind: 'until', date: '2026-12-06' } }))).toMatchObject({ dates: [], error: 'endBeforeStart' });
    });

    it('count below 1', () => {
      expect(generateSeriesDates(rule({ end: { kind: 'count', n: 0 } }))).toMatchObject({ error: 'badCount' });
    });

    it('an end on the start date that is not a chosen weekday has no dates', () => {
      expect(generateSeriesDates(rule({ weekdays: [WED], end: { kind: 'until', date: '2026-12-07' } }))).toMatchObject({ error: 'noDates' });
    });
  });
});

describe('seriesOf (the form state)', () => {
  it('follows the form Date until the user chooses weekdays and a last day', () => {
    const state = { ...DEFAULT_REPEAT };
    const a = seriesOf(state, '2026-12-07', new Set());
    expect(a.dates[0]).toBe('2026-12-07');
    expect(a.dates).toHaveLength(12); // the Mondays of Dec 7 … Feb 22 (last day Feb 28)
    expect(a.dates.every((d) => dayOfWeek(d) === 1)).toBe(true);
    expect(seriesOf(state, '2026-12-08', new Set()).dates[0]).toBe('2026-12-08'); // Tuesday now
  });

  it('count mode and an explicit choice', () => {
    const state = { ...DEFAULT_REPEAT, weekdays: [1, 3], endKind: 'count' as const, count: 4, skipHolidays: false };
    expect(seriesOf(state, '2026-12-07', new Set()).dates).toEqual(['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16']);
  });
});
