import { expoNotifications, REMINDER_GROUP } from '../native';

const mockSchedule = jest.fn().mockResolvedValue('x');
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (...a: unknown[]) => mockSchedule(...a),
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
  getLastNotificationResponse: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
}));

/** B-14: every reminder carries the same explicit group key, so Android does not bundle them into an automatic group. */
it('schedules each reminder into the one reminders group', async () => {
  await expoNotifications.schedule({ id: 'a', title: 'T', body: 'B', at: new Date('2027-01-05T15:00:00Z'), url: '/today' });
  const arg = mockSchedule.mock.calls[0]![0];
  expect(arg.content.threadIdentifier).toBe(REMINDER_GROUP);
  expect(arg.content.data).toEqual({ url: '/today' });
});
