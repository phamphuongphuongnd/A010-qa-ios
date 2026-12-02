import * as Haptics from 'expo-haptics';

/** product.md §5.0: tick on a segmented / choice change, "success" on Complete / Mark as sent / Record payment. Never throws. */
export const haptics = {
  tick: () => Haptics.selectionAsync().catch(() => {}),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
};
