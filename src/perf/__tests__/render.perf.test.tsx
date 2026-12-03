/**
 * qa/perf (perf3): how much React work each screen costs to MOUNT on the large dataset (src/sample/large.ts) — the JS
 * side of "open the screen" that the query timings of large.perf.test.ts leave out — plus how many native views it
 * creates (each one is a shadow node + a native view on the phone). `test-renderer`, dev machine; the A13 release build
 * is far slower (perf2: 9 Today job cards ≈ 430 ms there). The table goes to qa/perf with
 * `PERF_OUT=qa/perf/<file>.md npx jest src/perf/__tests__/render.perf`.
 */
import { writeFileSync } from 'fs';

import { sql } from 'drizzle-orm';
import { act, type ReactElement } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer';

import { db } from '@/db/client';
import { LARGE_TODAY, loadLargeDataset } from '@/sample/large';
import { engine } from '@/services/engine';
import { ThemeProvider } from '@/theme';
import { JobCard } from '@/ui';

import { AgencyScreen } from '@/features/agencies/screens/AgencyScreen';
import { InvoiceDetailScreen } from '@/features/invoices/screens/InvoiceDetailScreen';
import { InvoicesScreen } from '@/features/invoices/screens/InvoicesScreen';
import { PaymentSheet } from '@/features/invoices/screens/PaymentSheet';
import { JobDetailScreen } from '@/features/jobs/screens/JobDetailScreen';
import { JobFormScreen } from '@/features/jobs/screens/JobFormScreen';
import { JobsScreen } from '@/features/jobs/screens/JobsScreen';
import { ReportsScreen } from '@/features/reports/screens/ReportsScreen';
import { TodayScreen } from '@/features/today/TodayScreen';

import { record, results, table } from '../bench';

jest.setTimeout(600_000);

jest.mock('@/db/client', () => {
  const { makeTestDb } = jest.requireActual('@/db/testing/testDb');
  return { db: makeTestDb(), expoDb: {}, sqlite: {}, DB_NAME: 'test.db' };
});
jest.mock('@/db/migrate', () => ({ ensureMigrated: jest.fn(), assertSchema: jest.fn(), REQUIRED_TABLES: [] }));
jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: () => ({ remove: () => {} }) }));
jest.mock('@shopify/flash-list', () => ({ FlashList: jest.requireActual('react-native').FlatList }));
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ __esModule: true, default: ({ children }: { children: unknown }) => children }));
jest.mock('@/services/clock', () => ({ useClock: () => new Date(2026, 11, 2, 10, 0) }));
jest.mock('@/files', () => ({ invoiceFiles: { exists: () => false, deleteInvoicePdf: jest.fn(), uri: (p: string) => p } }));
jest.mock('@/pdf/native', () => ({ invoicePdf: { make: jest.fn(() => new Promise(() => {})), share: jest.fn(), email: jest.fn() } }));
const mockParams: { current: Record<string, string> } = { current: {} };
const mockRouter = { back: jest.fn(), push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), dismissAll: jest.fn() };
jest.mock('@/services/router', () => ({ router: mockRouter }));
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams.current,
  usePreventRemove: jest.fn(),
  useFocusEffect: jest.fn(),
  router: mockRouter,
  useRouter: () => mockRouter,
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => `redirect:${href}`,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/ui', () => {
  const actual = jest.requireActual('@/ui');
  return { ...actual, Sheet: ({ visible, children, footer }: { visible: boolean; children: unknown; footer?: unknown }) => (visible ? [children, footer] : null) };
});

const one = <T,>(q: string) => db.get(sql.raw(q)) as T;

beforeAll(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 10, 0), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'hrtime', 'performance'] });
  loadLargeDataset({ db, engine, today: () => LARGE_TODAY, nowIso: () => '2026-12-02T15:00:00Z' });
});
afterAll(() => {
  jest.useRealTimers();
  const out = process.env.PERF_OUT;
  if (out) writeFileSync(out, `${table(results)}\n`);
});

function hostViews(root: Root): number {
  return root.container.queryAll((n: TestInstance) => typeof n.type === 'string').length;
}

/** Median mount time (render + commit + effects + deferred renders, all inside one act) and the host views it made. */
async function mount(name: string, el: () => ReactElement, runs = 7, note?: string) {
  const times: number[] = [];
  let views = 0;
  for (let i = 0; i <= runs; i++) {
    const root = createRoot();
    const t0 = performance.now();
    await act(async () => {
      root.render(<ThemeProvider preference="light">{el()}</ThemeProvider>);
    });
    const ms = performance.now() - t0;
    views = hostViews(root);
    act(() => root.unmount());
    if (i > 0) times.push(ms);
  }
  times.sort((a, b) => a - b);
  record(name, times[Math.floor(times.length / 2)]!, Infinity, runs, `${views} host views${note ? ` · ${note}` : ''}`);
}

describe('mount on the large dataset', () => {
  it('Today, Jobs, Job detail / form', async () => {
    await mount('Mount: Today (S-02)', () => <TodayScreen />);
    const job = one<{ id: number }>(`select id from jobs where status = 'completed' order by booked_start desc limit 1`).id;
    await mount('Mount: Jobs › Past (S-07)', () => <JobsScreen segment="past" />);
    await mount('Mount: Job detail (S-06)', () => <JobDetailScreen jobId={job} />);
    await mount('Mount: Job form, edit (S-03)', () => <JobFormScreen jobId={job} />);
  });

  it('JobCard alone (Needs closing, 3 quick actions) × 10', async () => {
    const cards = () => (
      <>
        {Array.from({ length: 10 }, (_, i) => (
          <JobCard
            key={i}
            agencyName="Lakeside Interpreting"
            agencyColor="blue"
            when="Tue, Dec 1 · 10:00 AM – 12:00 PM · Community"
            status="needs_closing"
            jobNumber="LKS-55790"
            onPress={() => {}}
            onComplete={() => {}}
            onCancelled={() => {}}
            onNoShow={() => {}}
          />
        ))}
      </>
    );
    await mount('Mount: 10 JobCard (Needs closing)', cards);
  });

  it('Invoices, the 110-line invoice, payment, Reports, Agency', async () => {
    mockParams.current = {};
    await mount('Mount: Invoices › Open (S-11)', () => <InvoicesScreen />);
    mockParams.current = { segment: 'all' };
    await mount('Mount: Invoices › All (S-11)', () => <InvoicesScreen />);
    const big = one<{ id: number; n: number }>(`select invoice_id as id, count(*) as n from invoice_lines group by invoice_id order by n desc limit 1`);
    mockParams.current = { id: String(big.id) };
    await mount(`Mount: Invoice detail, ${big.n} lines (S-12)`, () => <InvoiceDetailScreen />);
    const open = one<{ id: number }>(`select id from invoices where status = 'sent' order by id desc limit 1`);
    mockParams.current = { id: String(open.id) };
    await mount('Mount: Record payment (S-14)', () => <PaymentSheet />);
    mockParams.current = {};
    await mount('Mount: Reports (S-16)', () => <ReportsScreen />);
    const agency = one<{ id: number }>(`select id from agencies order by id limit 1`).id;
    await mount('Mount: Agency (S-08)', () => <AgencyScreen agencyId={agency} />);
  });
});
