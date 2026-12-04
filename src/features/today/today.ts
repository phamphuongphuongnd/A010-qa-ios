/**
 * S-02 Today data (product.md S-02, §8.3 "Today mong đợi"): reminder cards, Needs closing, Today, Next 7 days,
 * invoices to act on (Ready to send / Ready to submit / Overdue) and Set-aside of the last 30 days.
 */
import { sql } from 'drizzle-orm';

import { addDays, dateOf, daysOverdue, setAside, setAsidePeriod, type LocalDateTime, type SetAsideResult } from '@/domain';

import { getRateProfile, listAgencies } from '@/db/repos/agencies';
import { displayNumber, listInvoices } from '@/db/repos/invoices';
import { countJobsNotEntered, listJobs, listNeedsClosing } from '@/db/repos/jobs';
import { paymentsReceivedBetween } from '@/db/repos/payments';
import { getSettings, type SetAsideSettings } from '@/db/repos/settings';
import { listW2Sources } from '@/db/repos/w2';
import { jobs as jobsTable } from '@/db/schema';
import type { JobSummary as Job } from '@/db/repos/jobs';
import type { AppDb } from '@/db/types';
import { usableLastBackup } from '@/backup/lastBackup';
import { invoiceStatus } from '@/services/invoicing';

import { invoiceDeadline, type SubmitDeadline } from '../invoices/deadline';
import { isNow, needsClosing } from '../jobs/model';

/** product.md S-22: remind after 30 days without a backup. */
export const BACKUP_REMIND_DAYS = 30;
/** "Next 7 days": at most 5 jobs, then "See all". */
export const NEXT_LIMIT = 5;

export interface TodayInvoice {
  id: number;
  kind: 'invoice' | 'reconciliation';
  agencyName: string;
  agencyColor: string;
  status: 'ready_to_send' | 'ready_to_submit' | 'overdue';
  /** Ready: the total; overdue: what is still unpaid. */
  amountCents: number;
  periodStart: string;
  periodEnd: string;
  /** "MLLS-6" (null for a draft / portal period). */
  number: string | null;
  daysOverdue: number;
  /** E1: earliest agency deadline to submit this unsent invoice's jobs (Ready to send / submit rows); null = no window. */
  sendBy: SubmitDeadline | null;
  /** Portal period ready to submit: jobs not marked as entered in the portal yet (0 otherwise). */
  notEntered: number;
}

export interface TodayModel {
  hasPayers: boolean;
  hasJobs: boolean;
  sampleLoaded: boolean;
  /** Days since the last backup (or since the first job, never backed up) once over the reminder threshold. */
  backupDays: number | null;
  /** Never backed up (the reminder says so). */
  neverBackedUp: boolean;
  needsClosing: Job[];
  today: Job[];
  next: Job[];
  nextMore: boolean;
  invoices: TodayInvoice[];
  setAside: { result: SetAsideResult; percents: SetAsideSettings } | null;
}

const DAY_MS = 86_400_000;

function firstJobCreatedAt(db: AppDb): string | null {
  const r = db.select({ m: sql<string | null>`min(${jobsTable.createdAt})` }).from(jobsTable).get();
  return r?.m ?? null;
}

/** Whole days between an ISO timestamp and `now` (a JS date). */
export function daysSince(iso: string, now: Date): number {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.floor((now.getTime() - t) / DAY_MS) : 0;
}

/** The part of S-02 under Today (Invoices to act on, Set aside). */
export type TodayRest = Pick<TodayModel, 'invoices' | 'setAside'>;
export type TodayTop = Omit<TodayModel, keyof TodayRest>;

export function todayModel(db: AppDb, now: LocalDateTime, clock: Date = new Date()): TodayModel {
  return { ...todayTop(db, now, clock), ...todayRest(db, now) };
}

/** Reminders, Needs closing, Today, Next 7 days — what Today's first frame draws (perf3). */
export function todayTop(db: AppDb, now: LocalDateTime, clock: Date = new Date()): TodayTop {
  const today = dateOf(now);
  const settings = getSettings(db);
  const hasPayers = listAgencies(db).length > 0 || listW2Sources(db).length > 0;
  const firstCreated = firstJobCreatedAt(db);
  const hasJobs = firstCreated !== null;

  // Backup reminder (not while only the sample is loaded).
  let backupDays: number | null = null;
  const lastBackupAt = usableLastBackup(settings.lastBackupAt, clock);
  const neverBackedUp = !lastBackupAt;
  if (!settings.sampleLoaded && hasJobs) {
    const since = lastBackupAt ?? firstCreated;
    const days = since ? daysSince(since, clock) : 0;
    if (days > BACKUP_REMIND_DAYS) backupDays = days;
  }

  const closing = listNeedsClosing(db, now);
  const closingIds = new Set(closing.map((j) => j.id));
  // Today: booked today, plus a job running now that began yesterday (crosses midnight).
  const around = listJobs(db, { from: addDays(today, -1), to: today }, 'asc');
  const todayJobs = around.filter((j) => !closingIds.has(j.id) && (dateOf(j.bookedStart) === today || isNow(j, now)) && !needsClosing(j, now));
  const upcoming = listJobs(db, { from: addDays(today, 1), to: addDays(today, 7), statuses: ['upcoming'] }, 'asc');

  return {
    hasPayers,
    hasJobs,
    sampleLoaded: settings.sampleLoaded,
    backupDays,
    neverBackedUp,
    needsClosing: closing,
    today: todayJobs,
    next: upcoming.slice(0, NEXT_LIMIT),
    nextMore: upcoming.length > NEXT_LIMIT,
  };
}

/** Invoices to act on + Set aside · last 30 days: drawn right after the first frame (every invoice is read). */
export function todayRest(db: AppDb, now: LocalDateTime): TodayRest {
  const today = dateOf(now);
  const settings = getSettings(db);
  const agencies = listAgencies(db, { includeArchived: true });

  // Invoices that need the user: period over (Ready to send / submit) or overdue.
  const names = new Map(agencies.map((a) => [a.id, a]));
  const invoices: TodayInvoice[] = [];
  const windows = new Map<number, number | null>();
  for (const inv of listInvoices(db)) {
    const status = invoiceStatus(inv, inv.paidCents, today);
    if (status !== 'ready_to_send' && status !== 'ready_to_submit' && status !== 'overdue') continue;
    const a = names.get(inv.agencyId);
    let sendBy: SubmitDeadline | null = null;
    if (status !== 'overdue') {
      if (!windows.has(inv.agencyId)) windows.set(inv.agencyId, a ? getRateProfile(db, a.id).billing.submitWithinDays : null);
      sendBy = invoiceDeadline(db, inv.id, windows.get(inv.agencyId) ?? null, today);
    }
    invoices.push({
      id: inv.id,
      kind: inv.kind,
      agencyName: a?.name ?? '',
      agencyColor: a?.color ?? 'slate',
      status,
      amountCents: status === 'overdue' ? Math.max(0, inv.totalCents - inv.paidCents) : inv.totalCents,
      periodStart: inv.periodStart,
      periodEnd: inv.periodEnd,
      number: displayNumber(inv),
      daysOverdue: status === 'overdue' && inv.dueOn ? daysOverdue(inv.dueOn, today) : 0,
      sendBy,
      notEntered: status === 'ready_to_submit' ? countJobsNotEntered(db, inv.id) : 0,
    });
  }
  // Ready first (the period that ended earliest on top, as in the mockup), then overdue.
  invoices.sort((a, b) => {
    const ra = a.status === 'overdue' ? 1 : 0;
    const rb = b.status === 'overdue' ? 1 : 0;
    return ra - rb || (a.periodEnd < b.periodEnd ? -1 : a.periodEnd > b.periodEnd ? 1 : a.id - b.id);
  });

  // Set-aside, last 30 days (1099 payments only — W-2 never has payments).
  const percents = settings.setAside;
  let aside: TodayModel['setAside'] = null;
  if (percents.taxesPercent !== null || percents.retirementPercent !== null) {
    const period = setAsidePeriod('last_30_days', today);
    const received = paymentsReceivedBetween(db, period.start, period.end).reduce((s, p) => s + p.amountCents, 0);
    aside = { result: setAside(received, percents), percents };
  }
  return { invoices, setAside: aside };
}
