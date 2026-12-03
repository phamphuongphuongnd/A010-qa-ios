/**
 * Local notifications (S3, product.md §6). Root layout plug-in (app/_layout.tsx, coordinator):
 * `useNotificationSetup()` once inside the root stack (after RouterBridge) — Android channel, foreground display,
 * tap → screen, and the reminder plan re-synced at start, on data / settings changes and when the app comes back.
 */
import type { Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, Linking } from 'react-native';

import { db, useTablesVersion } from '@/db';
import { t } from '@/i18n';
import { perfMark } from '@/perf/marks';
import { router } from '@/services/router';
import { afterFirstScreen } from '@/services/startupGate';

import type { PermissionState } from './adapter';
import { expoNotifications, onNotificationTap, setupNativeNotifications } from './native';
import { cancelAllScheduled, ensureNotificationPermission, syncNotifications } from './sync';

export { REMINDER_CHANNEL, makeFakeNotifications } from './adapter';
export type { LocalNotification, NotificationAdapter, PermissionState } from './adapter';
export { planNotifications } from './plan';
export { readSwitches, writeReminders, type RemindersSetting } from './sync';

/** Re-plan now. Never throws. */
export function refreshNotifications(): Promise<void> {
  return syncNotifications(db, expoNotifications).then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Hooks for S1 (wired by the coordinator at the Phase 2 merge):
 * - `setBackupReminderHooks({ refreshReminders, afterRestore })` from '@/backup' — after a backup / a restore;
 * - `setAfterDataWipe(cancelAllReminders)` from '@/features/settings/actions' — after Delete all / Remove sample.
 * The §6 backup reminder ("Time to back up — last backup 31 days ago.") is planned here (plan.ts, id `tb-backup`).
 */
export const refreshReminders = refreshNotifications;

/** After a restore: the restored database decides what is due — re-plan everything. Never throws. */
export function afterRestore(): Promise<void> {
  return cancelAllReminders().then(refreshNotifications);
}

/** Cancels every scheduled Terpbook reminder. Never throws. */
export function cancelAllReminders(): Promise<void> {
  return cancelAllScheduled(expoNotifications).catch(() => undefined);
}

/** Permission prompt (at most when the system still can show it), then re-plan. */
export async function askNotificationPermission(): Promise<boolean> {
  const ok = await ensureNotificationPermission(db, expoNotifications).catch(() => false);
  await refreshNotifications();
  return ok;
}

export function notificationPermission(): Promise<PermissionState> {
  return expoNotifications.permission().catch(() => 'undetermined' as const);
}

export function openNotificationSettings(): void {
  Linking.openSettings().catch(() => {});
}

const WATCHED = ['invoices', 'payments', 'jobs', 'settings', 'agencies', 'rate_profiles'] as const;

export function useNotificationSetup(): void {
  'use no memo';
  const version = useTablesVersion(WATCHED);
  useEffect(() => {
    // The tap that cold-started the app opens its screen right away; the foreground handler + Android channel wait for
    // the first screen to settle (perf4).
    const offTap = onNotificationTap((url) => router.push(url as Href));
    perfMark('notifTap');
    const cancel = afterFirstScreen(() => {
      setupNativeNotifications(t('invoices:notify.channel')).catch(() => {});
      perfMark('notifSetup');
    });
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshNotifications();
    });
    return () => {
      cancel();
      app.remove();
      offTap();
    };
  }, []);
  // Coalesce bursts of writes (closing a job touches several tables). perf2: the first plan waits until the cold
  // start has settled (it reads every open invoice and re-schedules on the native side).
  const first = useRef(true);
  useEffect(() => {
    const id = setTimeout(() => void refreshNotifications(), first.current ? 3000 : 800);
    first.current = false;
    return () => clearTimeout(id);
  }, [version]);
}
