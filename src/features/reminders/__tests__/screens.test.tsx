/**
 * S-21 renders on the §8 sample (clock Wed Dec 2, 2026 10:00 AM) with the mockup's numbers.
 */
import { listHolidays } from '@/db/repos/holidays';
import { getSettings } from '@/db/repos/settings';
import { sampleDeps } from '@/features/testing/sampleDb';
import { renderScreen, texts } from '@/features/testing/render';
import type { AppDb } from '@/db/types';

import { RemindersScreen } from '../screens/RemindersScreen';

const mockDb: { current: AppDb | null } = { current: null };
const mockParams: { current: Record<string, string> } = { current: {} };
const mockPush = jest.fn();

jest.mock('@/db/client', () => ({
  get db() {
    return mockDb.current;
  },
  DB_NAME: 'test.db',
}));
jest.mock('@/db/migrate', () => ({ ensureMigrated: jest.fn(), assertSchema: jest.fn(), REQUIRED_TABLES: [] }));
jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: jest.fn(() => ({ remove: jest.fn() })) }));
// FlashList ships ES modules Jest does not compile (S-12 / S-15 lines are a FlashList since perf3): a FlatList stands in.
jest.mock('@shopify/flash-list', () => ({ FlashList: jest.requireActual('react-native').FlatList }));
jest.mock('@/services/clock', () => ({ useClock: () => new Date(2026, 11, 2, 10, 0) }));
jest.mock('@/files', () => ({ invoiceFiles: { exists: () => false, deleteInvoicePdf: jest.fn(), uri: (p: string) => p } }));
jest.mock('@/pdf/native', () => ({ invoicePdf: { make: jest.fn(() => new Promise(() => {})), share: jest.fn(), email: jest.fn() } }));
const mockAsk = jest.fn(async () => false);
jest.mock('@/notifications', () => ({
  ...jest.requireActual('@/notifications/sync'),
  notificationPermission: async () => 'denied',
  askNotificationPermission: () => mockAsk(),
  refreshNotifications: jest.fn(async () => undefined),
  openNotificationSettings: jest.fn(),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams.current,
  usePreventRemove: jest.fn(),
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, [cb]),
  router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn(), replace: jest.fn() },
  useRouter: () => ({ back: jest.fn() }),
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => `redirect:${href}`,
}));

beforeEach(() => {
  mockDb.current = sampleDeps().db;
  mockParams.current = {};
});

it('S-21: switches, denied banner, holidays of the year', async () => {
  const root = await renderScreen(<RemindersScreen />);
  const all = texts(root.container).join('|');
  for (const s of [
    'Invoice period ended',
    '9:00 AM the day after a period ends',
    'Invoice overdue',
    'Close today’s jobs',
    'Only when a job is still open',
    '7:00 PM',
    'Backup reminder',
    'Notifications are off in system settings',
    'Open settings',
    'Holidays · 2026',
    'Thanksgiving Day',
    'Thu, Nov 26',
    'Add date',
  ]) {
    expect(all).toContain(s);
  }
  expect(listHolidays(mockDb.current!).filter((h) => h.date.startsWith('2026-'))).toHaveLength(11);
  expect(getSettings(mockDb.current!).reminders.periodEnd).toBe(true);
});
