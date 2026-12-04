/**
 * Recurring jobs (S-03 "Repeat"): one Upcoming job per date, all in one transaction. Each is an ordinary independent
 * job — no series id, so editing or deleting one never touches the others (product.md S-03). The jobs copy the form
 * (payer, type, times, team, location, note…), except the agency job # (agencies number each assignment).
 */
import { addDays, daysBetween } from '@/domain/time';
import type { LocalDate } from '@/domain/types';

import { ServiceError } from './errors';
import { inTx } from './invoicing';
import { createJob, type JobFields } from './jobs';
import type { ServiceDeps } from './ports';

/** A series never holds more jobs than this (the date generator cuts at the same number). */
export const MAX_SERIES_JOBS = 60;

/** The form's booked start / end moved to `date`; an end that is earlier on the clock stays "next day" (§3.1). */
function onDate(fields: JobFields, date: LocalDate): Pick<JobFields, 'bookedStart' | 'bookedEnd'> {
  const first = fields.bookedStart.slice(0, 10);
  const shift = (dt: string) => `${addDays(dt.slice(0, 10), daysBetween(first, date))}${dt.slice(10)}`;
  return { bookedStart: shift(fields.bookedStart), bookedEnd: shift(fields.bookedEnd) };
}

/** Creates the jobs of a series; returns their ids in date order. All or nothing. */
export function createJobSeries(deps: ServiceDeps, fields: JobFields, dates: readonly LocalDate[]): number[] {
  if (dates.length === 0) throw new ServiceError('series_empty', 'A series needs at least one date');
  if (dates.length > MAX_SERIES_JOBS) throw new ServiceError('series_too_long', `A series holds at most ${MAX_SERIES_JOBS} jobs`);
  return inTx(deps, (d) =>
    [...dates].sort().map((date) => createJob(d, { ...fields, ...onDate(fields, date), jobNo: null, offeredAt: fields.offeredAt ?? null }).jobId),
  );
}
