/**
 * S-16 / S-16a / S-17 render on the §8 sample (clock Wed Dec 2, 2026 10:00 AM) with the mockup's numbers.
 */
import { sampleDeps } from '@/features/testing/sampleDb';
import { press, renderScreen, texts } from '@/features/testing/render';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';

import { SetAsideScreen } from '@/features/setaside/screens/SetAsideScreen';

import { ExportSheet } from '../screens/ExportSheet';
import { ReportsScreen } from '../screens/ReportsScreen';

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
jest.mock('@/csv/native', () => ({ shareCsv: jest.fn(async () => undefined) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams.current,
  usePreventRemove: jest.fn(),
  useFocusEffect: jest.fn(),
  router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn(), replace: jest.fn() },
  useRouter: () => ({ back: jest.fn() }),
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => `redirect:${href}`,
}));

beforeEach(() => {
  mockDb.current = sampleDeps().db;
  mockParams.current = {};
  mockPush.mockClear();
});

it('S-16 Reports: Last month = November by job date (§8.3)', async () => {
  const root = await renderScreen(<ReportsScreen />);
  await press(root, 'Last month');
  const all = texts(root.container).join('|');
  for (const s of [
    'November 2026 · Billed (1099)',
    '$3,410.42',
    '$937.50',
    '$418.50',
    '+ $2,054.42 not sent yet',
    '$384.00',
    '3 shifts · 12 h',
    '2026 by month',
    'November: $3,410.42 billed · $384.00 W-2 (est.)',
    'Lakeside Interpreting',
    '$1,825.50',
    '30.0',
    'Lakeside 140 · Metro 66',
    '206 mi',
    '96 mi',
    '$67.20',
    'Parking — keep for your records',
    '3 billable · 1 not billable',
    'Export CSV',
    'Terpbook does math, not tax advice.',
  ]) {
    expect(all).toContain(s);
  }
  await press(root, 'Export CSV');
  expect(mockPush).toHaveBeenCalledWith('/reports/export');
});

it('S-16 empty state', async () => {
  mockDb.current = makeTestDb();
  const root = await renderScreen(<ReportsScreen />);
  expect(texts(root.container).join('|')).toContain('Reports appear after your first completed job.');
});

it('S-16a Export CSV sheet', async () => {
  const root = await renderScreen(<ExportSheet />);
  const all = texts(root.container).join('|');
  for (const s of ['Export CSV', '2026', '2025', 'Jobs', '22 columns · 1099 and W-2', 'Payments', 'Expenses & miles', 'CEUs']) expect(all).toContain(s);
  expect(all).toContain('terpbook-jobs-2026.csv · date, agency_or_employer, income_type, job_number … invoice_status');
});

it('S-17 Set-aside: last 30 days', async () => {
  const root = await renderScreen(<SetAsideScreen />);
  const all = texts(root.container).join('|');
  for (const s of ['% for taxes', 'Received from agencies', '$937.50', 'Taxes 25%', '$234.38', 'Retirement 10%', '$93.75', '$328.13', 'W-2 pay isn’t included — your employer withholds.']) {
    expect(all).toContain(s);
  }
});
