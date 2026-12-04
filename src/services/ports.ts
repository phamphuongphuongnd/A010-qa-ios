/**
 * What the services need from the billing engine (1B, src/domain). Injected (`ServiceDeps.engine`) so the data layer is
 * tested with a fake (./testing/fakeEngine.ts) and never imports src/domain logic directly.
 */
import type { BillingCycle, JobBilling, JobInput, LocalDate, PaySchedule, RateProfile } from '@/domain/types';

import type { AppDb } from '@/db/types';

export interface BillingEngine {
  /** Bills one closed Agency job with a Rule snapshot (product.md §3.1–§3.7). */
  billJob(job: JobInput, profile: RateProfile, ctx: { holidays: ReadonlySet<LocalDate> }): JobBilling;
  /** The Billing period containing `date` (§3.8); per_job → the job's own day. */
  periodFor(date: LocalDate, cycle: BillingCycle): { start: LocalDate; end: LocalDate };
  /** Due date for an invoice received on `issued`: Issue date + Net X days, or the agency's pay schedule (§3.8). */
  dueDate(issued: LocalDate, netDays: number, schedule?: PaySchedule): LocalDate;
}

export interface ServiceDeps {
  db: AppDb;
  engine: BillingEngine;
  /** The phone's local date "today" (Mark as sent default, routing of jobs from an already-sent period). */
  today: () => LocalDate;
  /** Row timestamp (ISO 8601 UTC) for `closed_at`. */
  nowIso?: () => string;
}
