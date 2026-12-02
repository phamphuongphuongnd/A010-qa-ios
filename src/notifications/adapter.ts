/**
 * Local notifications (product.md §6) behind a small adapter: the phone's is ./native.ts (expo-notifications), Jest
 * uses `makeFakeNotifications()`. Local only — no push token, no network. Pattern from A008 src/notifications.
 */
export type PermissionState = 'granted' | 'denied' | 'undetermined';

/** Android channel (created by `setupNativeNotifications`). */
export const REMINDER_CHANNEL = 'reminders';

export interface LocalNotification {
  /** Stable id ("tb-period-12"): scheduling again with the same id replaces the old one. */
  id: string;
  title: string;
  body: string;
  at: Date;
  /** In-app path opened on tap (a `routes.*` value). */
  url: string;
}

export interface NotificationAdapter {
  permission(): Promise<PermissionState>;
  /** Shows the system prompt when it still can; returns the state after. */
  requestPermission(): Promise<PermissionState>;
  schedule(n: LocalNotification): Promise<void>;
  cancel(id: string): Promise<void>;
  scheduledIds(): Promise<string[]>;
}

export function makeFakeNotifications(initial: PermissionState = 'granted') {
  let state = initial;
  let asked = 0;
  const scheduled = new Map<string, LocalNotification>();
  const adapter: NotificationAdapter = {
    permission: async () => state,
    async requestPermission() {
      asked++;
      if (state === 'undetermined') state = 'granted';
      return state;
    },
    async schedule(n) {
      scheduled.set(n.id, n);
    },
    async cancel(id) {
      scheduled.delete(id);
    },
    scheduledIds: async () => [...scheduled.keys()],
  };
  return {
    adapter,
    scheduled,
    asked: () => asked,
    setPermission: (s: PermissionState) => {
      state = s;
    },
  };
}
