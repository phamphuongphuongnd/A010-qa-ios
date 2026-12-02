/**
 * Local notifications (S3, product.md §6). Root layout plug-in (app/_layout.tsx, coordinator):
 * `useNotificationSetup()` once inside the root stack (after RouterBridge) — Android channel, foreground display,
 * tap → screen, and the reminder plan re-synced at start, on data / settings changes and when the app comes back.
 */
import type { Href } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Linking } from 'react-native';

import { db, useTablesVersion } from '@/db';
import { t } from '@/i18n';
import { router } from '@/services/router';

import type { PermissionState } from './adapter';
import { expoNotifications, onNotificationTap, setupNativeNotifications } from './native';
import { ensureNotificationPermission, syncNotifications } from './sync';

export * from './adapter';
export { planNotifications } from './plan';
export { readSwitches, writeReminders, type RemindersSetting } from './sync';

/** Re-plan now. Never throws. */
export function refreshNotifications(): Promise<void> {
  return syncNotifications(db, expoNotifications).then(
    () => undefined,
    () => undefined,
  );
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
    setupNativeNotifications(t('invoices:notify.channel')).catch(() => {});
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshNotifications();
    });
    const offTap = onNotificationTap((url) => router.push(url as Href));
    return () => {
      app.remove();
      offTap();
    };
  }, []);
  // Coalesce bursts of writes (closing a job touches several tables).
  useEffect(() => {
    const id = setTimeout(() => void refreshNotifications(), 800);
    return () => clearTimeout(id);
  }, [version]);
}
