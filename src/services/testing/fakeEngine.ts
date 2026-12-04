/**
 * A stand-in billing engine for the data-layer tests (Jest only) until 1B's engine is merged.
 * Periods and due dates follow product.md §3.8 (tests check invoice grouping); billing is deliberately simple:
 * completed → actual minutes (rounded up to the increment, at least the minimum) × type / team / base rate; cancelled →
 * tier % of max(booked, minimum); no-show → no-show % of max(booked, minimum); reimbursable expenses as lines.
 * `totalFor` overrides a job's total (one service line) — the sample test feeds it the §8.2 totals.
 */
import type { BillingCycle, JobBilling, JobInput, LocalDate, RateProfile } from '@/domain/types';

import { dueDate } from '@/domain/periods';

import type { BillingEngine } from '../ports';
import { centsFor, spanMinutes } from '../time';

const DAY = 86_400_000;
const toDay = (d: LocalDate) => Date.parse(`${d}T00:00:00Z`) / DAY;
const fromDay = (n: number): LocalDate => new Date(n * DAY).toISOString().slice(0, 10);
const lastOfMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const pad = (n: number) => String(n).padStart(2, '0');

export function fakePeriodFor(date: LocalDate, cycle: BillingCycle): { start: LocalDate; end: LocalDate } {
  const [y, m, d] = date.split('-').map(Number);
  switch (cycle.kind) {
    case 'per_job':
      return { start: date, end: date };
    case 'weekly': {
      const n = toDay(date);
      const dow = new Date(n * DAY).getUTCDay();
      const start = n - ((dow - cycle.weekStartsOn + 7) % 7);
      return { start: fromDay(start), end: fromDay(start + 6) };
    }
    case 'biweekly': {
      const a = toDay(cycle.anchorDate);
      const start = a + Math.floor((toDay(date) - a) / 14) * 14;
      return { start: fromDay(start), end: fromDay(start + 13) };
    }
    case 'semi_monthly':
      return d <= 15
        ? { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-15` }
        : { start: `${y}-${pad(m)}-16`, end: `${y}-${pad(m)}-${pad(lastOfMonth(y, m))}` };
    case 'monthly':
      return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(lastOfMonth(y, m))}` };
  }
}

const hoursBetween = (from: string, to: string) => (Date.parse(`${to}:00Z`) - Date.parse(`${from}:00Z`)) / 3_600_000;
const NOT_BILLABLE: JobBilling = { billable: false, billableMinutes: 0, lines: [], totalCents: 0, surcharges: [] };

export type FakeEngine = BillingEngine & { calls: number };

export function makeFakeEngine(opts: { totalFor?: (job: JobInput) => number | 'not_billable' | undefined } = {}): FakeEngine {
  const eng: FakeEngine = {
    calls: 0,
    periodFor: fakePeriodFor,
    dueDate: (issued, netDays, schedule) => (schedule && schedule.kind !== 'net' ? dueDate(issued, netDays, schedule) : fromDay(toDay(issued) + netDays)),
    billJob(job: JobInput, p: RateProfile): JobBilling {
      eng.calls++;
      const override = opts.totalFor?.(job);
      if (override === 'not_billable') return NOT_BILLABLE;
      if (typeof override === 'number') {
        return { billable: true, billableMinutes: 0, lines: [{ group: 'service', amountCents: override, tags: [] }], totalCents: override, surcharges: [] };
      }
      const rate = job.team && p.teamRateCents !== null ? p.teamRateCents : (p.typeRatesCents[job.type] ?? p.baseRateCents);
      const booked = spanMinutes(job.bookedStart, job.bookedEnd);
      const tags: JobBilling['lines'][number]['tags'] = [];
      const o = job.outcome;
      let minutes: number;
      if (o.kind === 'completed') {
        const actual = spanMinutes(o.actualStart, o.actualEnd);
        const inc = p.roundingMinutes;
        minutes = Math.max(inc ? Math.ceil(actual / inc) * inc : actual, p.minimumMinutes);
      } else if (o.kind === 'cancelled') {
        const notice = hoursBetween(o.noticeAt, job.bookedStart);
        const tier = p.cancellationTiers.find((t) => notice >= t.minNoticeHours) ?? p.cancellationTiers[p.cancellationTiers.length - 1];
        if (tier.percent === 0) return NOT_BILLABLE;
        minutes = Math.round((Math.max(booked, p.minimumMinutes) * tier.percent) / 100);
        tags.push('late_cancel');
      } else {
        minutes = Math.round((Math.max(booked, p.minimumMinutes) * p.noShowPercent) / 100);
        tags.push('no_show');
      }
      const lines: JobBilling['lines'] = [
        { group: 'service', minutes, rateCents: rate, amountCents: centsFor(minutes, rate), tags },
        ...job.expenses.filter((e) => e.reimbursable).map((e) => ({ group: 'expense' as const, expenseKind: e.kind, amountCents: e.amountCents, tags: [] })),
      ];
      return { billable: true, billableMinutes: minutes, lines, totalCents: lines.reduce((s, l) => s + l.amountCents, 0), surcharges: [] };
    },
  };
  return eng;
}
