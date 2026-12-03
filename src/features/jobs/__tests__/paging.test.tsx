/**
 * perf2: Jobs › Past grows 250 → 1,000 → everything as the list nears its end (reading 3,000 jobs at once froze the
 * A13 for 600 ms mid-scroll).
 */
import { act } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer';

import { db } from '@/db/client';
import { rawRun, rawValue } from '@/db/raw';
import { loadSampleData } from '@/sample/load';
import { engine } from '@/services/engine';
import { ThemeProvider } from '@/theme';

import { JobsScreen, RECENT_STEPS } from '../screens/JobsScreen';

jest.mock('@/db/client', () => {
  const { makeTestDb } = jest.requireActual('@/db/testing/testDb');
  return { db: makeTestDb(), expoDb: {}, sqlite: {}, DB_NAME: 'test.db' };
});
jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: () => ({ remove: () => {} }) }));
jest.mock('@/files', () => ({ invoiceFiles: { deleteInvoicePdf: jest.fn() } }));
// FlashList ships ES modules that Jest's transformIgnorePatterns (package.json) don't compile: a FlatList stands in.
jest.mock('@shopify/flash-list', () => ({ FlashList: jest.requireActual('react-native').FlatList }));
const mockRouter = { back: jest.fn(), push: jest.fn(), navigate: jest.fn(), dismissAll: jest.fn() };
jest.mock('@/services/router', () => ({ router: mockRouter }));
jest.mock('expo-router', () => ({ usePreventRemove: jest.fn(), useFocusEffect: jest.fn(), router: mockRouter, useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));

jest.mock('@/ui', () => {
  const actual = jest.requireActual('@/ui');
  // The Modal bottom sheet needs native gestures.
  return { ...actual, Sheet: ({ visible, children }: { visible: boolean; children: unknown }) => (visible ? children : null) };
});

const TOTAL_OLD = 1500;

beforeAll(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 10, 0), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  loadSampleData({ db, engine, today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' });
  // Years of closed jobs before the sample: one a day.
  rawRun(
    db,
    `with recursive n(i) as (select 1 union all select i + 1 from n where i < ${TOTAL_OLD})
     insert into jobs (agency_id, type, booked_start, booked_end, status, total_cents)
     select (select min(id) from agencies), (select type from jobs limit 1),
       strftime('%Y-%m-%dT09:00', '2025-01-01', '-' || i || ' days'), strftime('%Y-%m-%dT10:00', '2025-01-01', '-' || i || ' days'),
       'completed', 1000 from n`,
  );
});
afterAll(() => jest.useRealTimers());

let root: Root;
afterEach(() => act(() => root.unmount()));

const list = () => root.container.queryAll((n: TestInstance) => typeof n.props.onEndReachedThreshold === 'number')[0]!;
const jobsShown = () => (list().props.data as { jobs: unknown[] }[]).reduce((n, g) => n + g.jobs.length, 0);

it('Past reads the newest 250, then 1,000, then every job; no more steps after that', async () => {
  const all = Number(rawValue(db, 'select count(*) from jobs'));
  expect(all).toBeGreaterThan(RECENT_STEPS[1]!);
  root = createRoot();
  await act(async () => root.render(<ThemeProvider preference="light">{<JobsScreen segment="past" />}</ThemeProvider>));
  const first = jobsShown();
  expect(first).toBeGreaterThanOrEqual(RECENT_STEPS[0]! - 30); // past jobs of the newest 250 (a few are upcoming)
  expect(first).toBeLessThan(RECENT_STEPS[0]! + 10);

  await act(async () => list().props.onEndReached());
  const second = jobsShown();
  expect(second).toBeGreaterThan(RECENT_STEPS[1]! - 40);
  expect(second).toBeLessThan(RECENT_STEPS[1]! + 10);

  await act(async () => list().props.onEndReached());
  const third = jobsShown();
  expect(third).toBeGreaterThan(all - 40);
  expect(list().props.onEndReached).toBeUndefined();
});
