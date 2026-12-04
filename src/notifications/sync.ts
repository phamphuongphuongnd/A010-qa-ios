/**
 * Reads the plan input from SQLite and syncs the phone's scheduled reminders with it (never prompts). Call after any
 * change (the root hook does it on data / settings changes and when the app comes back to the foreground).
 */
import { and, asc, eq } from 'drizzle-orm';

import { getRateProfile, listAgencies } from '@/db/repos/agencies';
import { displayNumber, listInvoices } from '@/db/repos/invoices';
import { listJobs } from '@/db/repos/jobs';
import { getSettings, updateSettings, type AppSettings } from '@/db/repos/settings';
import { agencies } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { usableLastBackup } from '@/backup/lastBackup';
import { invoiceDeadline } from '@/features/invoices/deadline';

import type { LocalNotification, NotificationAdapter } from './adapter';
import { DEFAULT_CLOSE_MINUTE, ID_PREFIX, planNotifications, type PlanInput, type ReminderSwitches } from './plan';

/** S-21 settings (`needsClosingMinute` = time of "Close today's jobs"). */
export type RemindersSetting = AppSettings['reminders'];

export function readSwitches(db: AppDb): ReminderSwitches {
  const r = getSettings(db).reminders as RemindersSetting;
  return { ...r, closeMinute: r.needsClosingMinute ?? DEFAULT_CLOSE_MINUTE };
}

export function writeReminders(db: AppDb, patch: Partial<RemindersSetting>): void {
  const r = getSettings(db).reminders as RemindersSetting;
  updateSettings(db, { reminders: { ...r, ...patch } as AppSettings['reminders'] });
}

function localToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function planInput(db: AppDb): PlanInput {
  const ags = new Map(listAgencies(db, { includeArchived: true }).map((a) => [a.id, a]));
  const billing = new Map<number, { remind: boolean; submitWithinDays: number | null }>();
  const today = localToday();
  const invoices = listInvoices(db, { statuses: ['draft', 'finalized', 'sent', 'submitted'] }).flatMap((inv) => {
    const a = ags.get(inv.agencyId);
    if (!a || a.archivedAt) return [];
    if (!billing.has(a.id)) {
      const b = getRateProfile(db, a.id).billing;
      billing.set(a.id, { remind: b.remindAtPeriodEnd, submitWithinDays: b.submitWithinDays });
    }
    const bill = billing.get(a.id);
    const unsent = inv.status === 'draft' || inv.status === 'finalized';
    const deadline = unsent ? invoiceDeadline(db, inv.id, bill?.submitWithinDays ?? null, today) : null;
    return [
      {
        id: inv.id,
        recon: inv.kind === 'reconciliation',
        agencyName: a.name,
        remindAtPeriodEnd: bill?.remind ?? true,
        stored: inv.status,
        periodStart: inv.periodStart,
        periodEnd: inv.periodEnd,
        number: displayNumber(inv),
        totalCents: inv.totalCents,
        paidCents: inv.paidCents,
        dueOn: inv.dueOn,
        submitBy: deadline ? { date: deadline.date, jobs: deadline.jobs } : null,
      },
    ];
  });
  const s = getSettings(db);
  const first = db
    .select({ at: agencies.createdAt })
    .from(agencies)
    .where(and(eq(agencies.isSample, false)))
    .orderBy(asc(agencies.createdAt))
    .get();
  return {
    switches: readSwitches(db),
    invoices,
    openJobs: listJobs(db, { statuses: ['upcoming'] }, 'asc').map((j) => ({ bookedStart: j.bookedStart, bookedEnd: j.bookedEnd })),
    lastBackupAt: usableLastBackup(s.lastBackupAt, new Date()),
    firstDataAt: first?.at ? first.at : null,
  };
}

/** Replaces our scheduled reminders with the current plan (only when allowed). Returns the plan. */
/** What this run scheduled last, per adapter (id → the notification as JSON). */
const lastScheduled = new WeakMap<NotificationAdapter, Map<string, string>>();

export async function syncNotifications(db: AppDb, adapter: NotificationAdapter, now: Date = new Date()): Promise<LocalNotification[]> {
  const plan = planNotifications(planInput(db), now);
  if ((await adapter.permission()) !== 'granted') return plan;
  const keep = new Set(plan.map((n) => n.id));
  const scheduled = new Set(await adapter.scheduledIds());
  for (const id of scheduled) if (id.startsWith(ID_PREFIX) && !keep.has(id)) await adapter.cancel(id);
  // perf2: this runs after every write (closing a job, …) — re-schedule only what changed or is no longer pending.
  let last = lastScheduled.get(adapter);
  if (!last) lastScheduled.set(adapter, (last = new Map()));
  for (const id of [...last.keys()]) if (!keep.has(id)) last.delete(id);
  for (const n of plan) {
    const json = JSON.stringify(n);
    if (scheduled.has(n.id) && last.get(n.id) === json) continue;
    await adapter.schedule(n);
    last.set(n.id, json);
  }
  return plan;
}

/** Cancels every Terpbook reminder (after Delete all data / Remove sample data; the next sync re-plans). */
export async function cancelAllScheduled(adapter: NotificationAdapter): Promise<void> {
  for (const id of await adapter.scheduledIds()) if (id.startsWith(ID_PREFIX)) await adapter.cancel(id);
}

/** The system prompt at most once (S-21: first switch turned on). Returns whether notifications may be shown. */
export async function ensureNotificationPermission(db: AppDb, adapter: NotificationAdapter): Promise<boolean> {
  const state = await adapter.permission();
  if (state === 'granted') return true;
  if (state === 'denied') return false;
  updateSettings(db, { notificationsAsked: true });
  return (await adapter.requestPermission()) === 'granted';
}
