/**
 * product.md §6 reminders, planned as pure data from the database + S-21 switches, then synced to the phone
 * (./sync.ts). Wording exactly as §6:
 * - "Lakeside's period ended — invoice Nov 16–29 is ready ($978.00)." → S-12, 9:00 AM the day after the period ends
 *   (agency "Remind me when a period ends" + S-21 "Invoice period ended");
 * - "Bridge: Nov 16–30 is ready to submit in their portal ($298.50)." → S-15 (portal agency);
 * - "2 jobs for Lakeside must be sent by Dec 11." → S-12, 9:00 AM the day before the earliest agency submit deadline
 *   of an unsent invoice (agency "Agency's deadline to submit"; same switch as "Invoice period ended");
 * - "MLLS-6 is overdue — $637.50 was due Nov 16." → S-12, 9:00 AM the day after the Due date;
 * - "2 jobs from today still need closing." → S-02, at the chosen time (default 7:00 PM), only on days with a job
 *   still open by then (the next 7 days are planned; every sync replans);
 * - "Time to back up — last backup 31 days ago." → S-22, 10:00 AM once the last backup is over 30 days old, then weekly.
 * Only future times are scheduled; at most 60 (iOS keeps 64).
 */
import { addDays, formatShortDate } from '@/domain/time';
import { formatUsd } from '@/domain/money';
import type { LocalDate, LocalDateTime } from '@/domain/types';
import { agencyShortName, localDateAt, periodShort } from '@/features/invoices/format';
import { t } from '@/i18n';
import { routes } from '@/routes';

import type { LocalNotification } from './adapter';

export const MAX_SCHEDULED = 60;
export const ID_PREFIX = 'tb-';
export const DEFAULT_CLOSE_MINUTE = 19 * 60;
const PERIOD_MINUTE = 9 * 60;
const BACKUP_MINUTE = 10 * 60;
const BACKUP_DAYS = 31;
const DAY_MS = 86_400_000;

export interface ReminderSwitches {
  periodEnd: boolean;
  overdue: boolean;
  needsClosing: boolean;
  backup: boolean;
  /** Minute of day for "Close today's jobs". */
  closeMinute: number;
}

export interface PlanInvoice {
  id: number;
  recon: boolean;
  agencyName: string;
  /** The agency's own "Remind me when a period ends" (S-09f). */
  remindAtPeriodEnd: boolean;
  stored: 'draft' | 'finalized' | 'sent' | 'submitted' | 'closed_short';
  periodStart: LocalDate;
  periodEnd: LocalDate;
  /** Display number ("MLLS-6"); null for a Draft never numbered / a portal period. */
  number: string | null;
  totalCents: number;
  paidCents: number;
  dueOn: LocalDate | null;
  /** Earliest agency deadline to submit a job of this unsent invoice, with how many jobs share it; null = no window. */
  submitBy?: { date: LocalDate; jobs: number } | null;
}

export interface PlanInput {
  switches: ReminderSwitches;
  invoices: PlanInvoice[];
  /** Upcoming (not closed) jobs. */
  openJobs: { bookedStart: LocalDateTime; bookedEnd: LocalDateTime }[];
  lastBackupAt: string | null;
  /** Creation time of the first real (non-sample) agency: "never backed up" counts from there. */
  firstDataAt: string | null;
}

function localDateOf(d: Date): LocalDate {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** End of a job whose end may be written earlier than its start (→ next day). */
function endOf(start: LocalDateTime, end: LocalDateTime): LocalDateTime {
  return end > start ? end : `${addDays(end.slice(0, 10), 1)}${end.slice(10)}`;
}

function clock(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

function calendarDays(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / DAY_MS);
}

export function planNotifications(input: PlanInput, now: Date): LocalNotification[] {
  const s = input.switches;
  const out: LocalNotification[] = [];
  const future = (at: Date) => at.getTime() > now.getTime();

  for (const inv of input.invoices) {
    const short = agencyShortName(inv.agencyName);
    const period = periodShort(inv.periodStart, inv.periodEnd);
    if (s.periodEnd && inv.remindAtPeriodEnd && inv.stored === 'draft' && inv.totalCents > 0) {
      const at = localDateAt(addDays(inv.periodEnd, 1), PERIOD_MINUTE);
      if (future(at)) {
        out.push(
          inv.recon
            ? {
                id: `${ID_PREFIX}period-${inv.id}`,
                title: t('invoices:notify.readyToSubmitTitle'),
                body: t('invoices:notify.readyToSubmit', { agency: short, period, amount: formatUsd(inv.totalCents) }),
                at,
                url: routes.recon(inv.id) as string,
              }
            : {
                id: `${ID_PREFIX}period-${inv.id}`,
                title: t('invoices:notify.periodEndedTitle'),
                body: t('invoices:notify.periodEnded', { agency: short, period, amount: formatUsd(inv.totalCents) }),
                at,
                url: routes.invoice(inv.id) as string,
              },
        );
      }
    }
    if (s.periodEnd && inv.submitBy && (inv.stored === 'draft' || inv.stored === 'finalized')) {
      const at = localDateAt(addDays(inv.submitBy.date, -1), PERIOD_MINUTE);
      if (future(at)) {
        out.push({
          id: `${ID_PREFIX}deadline-${inv.id}`,
          title: t('invoices:notify.deadlineTitle'),
          body: t('invoices:notify.deadline', { count: inv.submitBy.jobs, agency: short, date: formatShortDate(inv.submitBy.date) }),
          at,
          url: (inv.recon ? routes.recon(inv.id) : routes.invoice(inv.id)) as string,
        });
      }
    }
    const left = inv.totalCents - inv.paidCents;
    if (s.overdue && (inv.stored === 'sent' || inv.stored === 'submitted') && inv.dueOn && left > 0) {
      const at = localDateAt(addDays(inv.dueOn, 1), PERIOD_MINUTE);
      if (future(at)) {
        out.push({
          id: `${ID_PREFIX}overdue-${inv.id}`,
          title: t('invoices:notify.overdueTitle'),
          body: t('invoices:notify.overdue', { name: inv.number ?? `${short} ${period}`, amount: formatUsd(left), date: formatShortDate(inv.dueOn) }),
          at,
          url: (inv.recon ? routes.recon(inv.id) : routes.invoice(inv.id)) as string,
        });
      }
    }
  }

  if (s.needsClosing) {
    const today = localDateOf(now);
    for (let i = 0; i < 7; i++) {
      const day = addDays(today, i);
      const at = localDateAt(day, s.closeMinute);
      if (!future(at)) continue;
      const limit = `${day}T${clock(s.closeMinute)}`;
      const count = input.openJobs.filter((j) => j.bookedStart.startsWith(day) && endOf(j.bookedStart, j.bookedEnd) <= limit).length;
      if (count > 0) {
        out.push({
          id: `${ID_PREFIX}close-${day}`,
          title: t('invoices:notify.closeTitle'),
          body: t('invoices:notify.close', { count }),
          at,
          url: routes.today() as string,
        });
      }
    }
  }

  const base = input.lastBackupAt ?? input.firstDataAt;
  if (s.backup && base) {
    const b = new Date(base);
    const dueDay = new Date(b.getTime() + BACKUP_DAYS * DAY_MS);
    let at = localDateAt(localDateOf(dueDay), BACKUP_MINUTE);
    while (!future(at)) at = new Date(at.getTime() + 7 * DAY_MS);
    out.push({
      id: `${ID_PREFIX}backup`,
      title: t('invoices:notify.backupTitle'),
      body: input.lastBackupAt ? t('invoices:notify.backup', { count: calendarDays(b, at) }) : t('invoices:notify.backupNever'),
      at,
      url: routes.backup() as string,
    });
  }

  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_SCHEDULED);
}
