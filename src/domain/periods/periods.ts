import { addDays, dayOfWeek, daysBetween, daysInMonth, toDayNumber } from '../time';
import type { BillingCycle, LocalDate } from '../types';

export type Period = { start: LocalDate; end: LocalDate };

/**
 * Billing period holding a date (§3.8; a Job belongs to the period of its Booked start date).
 * per_job → the Job's own day · weekly from `weekStartsOn` · biweekly counted from `anchorDate` (also backwards) ·
 * semi_monthly 1–15 / 16–end · monthly.
 */
export function periodFor(date: LocalDate, cycle: BillingCycle): Period {
  toDayNumber(date); // validates
  switch (cycle.kind) {
    case 'per_job':
      return { start: date, end: date };
    case 'weekly': {
      const back = (dayOfWeek(date) - cycle.weekStartsOn + 7) % 7;
      const start = addDays(date, -back);
      return { start, end: addDays(start, 6) };
    }
    case 'biweekly': {
      const k = Math.floor(daysBetween(cycle.anchorDate, date) / 14);
      const start = addDays(cycle.anchorDate, k * 14);
      return { start, end: addDays(start, 13) };
    }
    case 'semi_monthly': {
      const [y, m, d] = date.split('-').map(Number);
      const ym = date.slice(0, 7);
      return d <= 15
        ? { start: `${ym}-01`, end: `${ym}-15` }
        : { start: `${ym}-16`, end: `${ym}-${String(daysInMonth(y, m)).padStart(2, '0')}` };
    }
    case 'monthly': {
      const [y, m] = date.split('-').map(Number);
      const ym = date.slice(0, 7);
      return { start: `${ym}-01`, end: `${ym}-${String(daysInMonth(y, m)).padStart(2, '0')}` };
    }
  }
}

/** The period right after `period` under the same cycle. */
export function nextPeriod(period: Period, cycle: BillingCycle): Period {
  return periodFor(addDays(period.end, 1), cycle);
}

/** Has the period ended by `today`? (an open Draft becomes "Ready to send" the day after its end, §3.9) */
export function periodEnded(period: Period, today: LocalDate): boolean {
  return daysBetween(period.end, today) > 0;
}

/** Due date = Issue date + Net X days (§3.8). */
export function dueDate(issued: LocalDate, netDays: number): LocalDate {
  return addDays(issued, netDays);
}

/** Monday of the week holding `date` — the default "Every 2 weeks" anchor (§5.1 "neo Monday tuần này"). */
export function mondayOf(date: LocalDate): LocalDate {
  return addDays(date, -((dayOfWeek(date) + 6) % 7));
}

const CYCLE_TEXT: Record<BillingCycle['kind'], string> = {
  per_job: 'per job',
  weekly: 'weekly',
  biweekly: 'every 2 weeks',
  semi_monthly: 'twice a month',
  monthly: 'monthly',
};

/** "every 2 weeks", "twice a month" … (lower case, for sentences). */
export function cycleText(cycle: BillingCycle): string {
  return CYCLE_TEXT[cycle.kind];
}
