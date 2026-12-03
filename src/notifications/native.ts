/** expo-notifications on the phone (Jest never loads this file). Local only: no push registration. */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { REMINDER_CHANNEL, type NotificationAdapter, type PermissionState } from './adapter';

const toState = (p: Notifications.NotificationPermissionsStatus): PermissionState =>
  p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';

/**
 * B-14: one explicit group for all reminders. Without it Android bundled 4+ of them into its own automatic group, where a
 * tap on one line opened Today and cleared the whole bundle. With a group key (Android: group, iOS: thread) expo posts
 * its own summary (the titles as an inbox list) and each reminder keeps its own tap target (`data.url`).
 */
export const REMINDER_GROUP = 'terpbook-reminders';

export const expoNotifications: NotificationAdapter = {
  async permission() {
    return toState(await Notifications.getPermissionsAsync());
  },
  async requestPermission() {
    const now = await Notifications.getPermissionsAsync();
    if (now.granted || !now.canAskAgain) return toState(now);
    return toState(await Notifications.requestPermissionsAsync());
  },
  async schedule(n) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body, data: { url: n.url }, threadIdentifier: REMINDER_GROUP },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: REMINDER_CHANNEL },
    });
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
  async scheduledIds() {
    return (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  },
};

/** Foreground display + the Android channel. Call once at start. */
export async function setupNativeNotifications(channelName: string): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, { name: channelName, importance: AndroidImportance.DEFAULT });
}

/** Tap on a notification → its in-app path (`data.url`), also the tap that cold-started the app. */
export function onNotificationTap(open: (url: string) => void): () => void {
  const handle = (r: Notifications.NotificationResponse | null) => {
    const url = r?.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) open(url);
  };
  handle(Notifications.getLastNotificationResponse());
  Notifications.clearLastNotificationResponse();
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
