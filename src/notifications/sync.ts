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

import type { LocalNotification, NotificationAdapter } from './adapter';
import { DEFAULT_CLOSE_MINUTE, ID_PREFIX, planNotifications, type PlanInput, type ReminderSwitches } from './plan';

/**
 * S-21 settings. TODO(merge P2): `AppSettings.reminders` has no time for "Close today's jobs" yet — it rides in the
 * same JSON value as `needsClosingMinute` (getSettings keeps unknown fields of a stored value) until the coordinator
 * adds it to src/db/repos/settings.ts.
 */
export type RemindersSetting = AppSettings['reminders'] & { needsClosingMinute?: number };

export function readSwitches(db: AppDb): ReminderSwitches {
  const r = getSettings(db).reminders as RemindersSetting;
  return { ...r, closeMinute: r.needsClosingMinute ?? DEFAULT_CLOSE_MINUTE };
}

export function writeReminders(db: AppDb, patch: Partial<RemindersSetting>): void {
  const r = getSettings(db).reminders as RemindersSetting;
  updateSettings(db, { reminders: { ...r, ...patch } as AppSettings['reminders'] });
}

export function planInput(db: AppDb): PlanInput {
  const ags = new Map(listAgencies(db, { includeArchived: true }).map((a) => [a.id, a]));
  const remind = new Map<number, boolean>();
  const invoices = listInvoices(db, { statuses: ['draft', 'sent', 'submitted'] }).flatMap((inv) => {
    const a = ags.get(inv.agencyId);
    if (!a || a.archivedAt) return [];
    if (!remind.has(a.id)) remind.set(a.id, getRateProfile(db, a.id).billing.remindAtPeriodEnd);
    return [
      {
        id: inv.id,
        recon: inv.kind === 'reconciliation',
        agencyName: a.name,
        remindAtPeriodEnd: remind.get(a.id) ?? true,
        stored: inv.status,
        periodStart: inv.periodStart,
        periodEnd: inv.periodEnd,
        number: displayNumber(inv),
        totalCents: inv.totalCents,
        paidCents: inv.paidCents,
        dueOn: inv.dueOn,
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
    lastBackupAt: s.lastBackupAt,
    firstDataAt: first?.at ? first.at : null,
  };
}

/** Replaces our scheduled reminders with the current plan (only when allowed). Returns the plan. */
export async function syncNotifications(db: AppDb, adapter: NotificationAdapter, now: Date = new Date()): Promise<LocalNotification[]> {
  const plan = planNotifications(planInput(db), now);
  if ((await adapter.permission()) !== 'granted') return plan;
  const keep = new Set(plan.map((n) => n.id));
  for (const id of await adapter.scheduledIds()) if (id.startsWith(ID_PREFIX) && !keep.has(id)) await adapter.cancel(id);
  for (const n of plan) await adapter.schedule(n);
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
