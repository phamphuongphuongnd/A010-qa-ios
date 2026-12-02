/**
 * S-07 Jobs list (pure): segment (Upcoming · Past · All), agency filter (several), status filter (Needs closing,
 * Completed, Cancelled, No-show), "Search job #", grouped by booked day.
 */
import { dateOf, type LocalDate, type LocalDateTime } from '@/domain';

import type { JobListItem as Job } from '@/db/repos/jobs';
import type { JobsSegment } from '@/routes';

import { needsClosing } from './model';

export const STATUS_FILTERS = ['needs_closing', 'completed', 'cancelled', 'no_show'] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export interface JobsFilter {
  segment: JobsSegment;
  /** Payer keys: `a<agencyId>` / `w<w2Id>`; empty = all agencies. */
  payers: string[];
  statuses: StatusFilter[];
  query: string;
}

export const payerKeyOf = (j: Pick<Job, 'agencyId' | 'w2Id'>) => (j.agencyId !== null ? `a${j.agencyId}` : `w${j.w2Id}`);

/** "#lks-558" → "lks-558". */
export const normalizeQuery = (q: string) => q.trim().replace(/^#/, '').replace(/\s+/g, '').toLowerCase();

/** Still to happen (not yet ended) — the Upcoming segment. Needs closing belongs to Past (mockup S-07). */
const isAhead = (j: Job, now: LocalDateTime) => j.status === 'upcoming' && !needsClosing(j, now);

function matchesStatus(j: Job, statuses: readonly StatusFilter[], now: LocalDateTime): boolean {
  if (statuses.length === 0) return true;
  return statuses.some((s) => (s === 'needs_closing' ? needsClosing(j, now) : j.status === s));
}

/** `jobs` in any order → the visible list (Upcoming soonest first; Past / All newest first). */
export function filterJobs<T extends Job>(jobs: readonly T[], f: JobsFilter, now: LocalDateTime): T[] {
  const q = normalizeQuery(f.query);
  const out = jobs.filter((j) => {
    if (f.segment === 'upcoming' && !isAhead(j, now)) return false;
    if (f.segment === 'past' && isAhead(j, now)) return false;
    if (f.payers.length && !f.payers.includes(payerKeyOf(j))) return false;
    if (!matchesStatus(j, f.statuses, now)) return false;
    if (q && !(j.jobNo ?? '').replace(/\s+/g, '').toLowerCase().includes(q)) return false;
    return true;
  });
  const asc = f.segment === 'upcoming';
  return out.sort((a, b) => (a.bookedStart === b.bookedStart ? a.id - b.id : a.bookedStart < b.bookedStart ? -1 : 1) * (asc ? 1 : -1));
}

export interface DayGroup<T extends Job = Job> {
  date: LocalDate;
  jobs: T[];
}

/** Consecutive jobs of one booked day under one label ("Tue, Nov 17"). */
export function groupByDay<T extends Job>(jobs: readonly T[]): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const j of jobs) {
    const d = dateOf(j.bookedStart);
    const last = groups[groups.length - 1];
    if (last && last.date === d) last.jobs.push(j);
    else groups.push({ date: d, jobs: [j] });
  }
  return groups;
}

export const isFiltered = (f: JobsFilter) => f.payers.length > 0 || f.statuses.length > 0 || normalizeQuery(f.query) !== '';

export const clearFilters = (f: JobsFilter): JobsFilter => ({ ...f, payers: [], statuses: [], query: '' });
