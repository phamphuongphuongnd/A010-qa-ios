/**
 * S-11 / S-12 / S-14 / S-15 render on the §8 sample (clock Wed Dec 2, 2026 10:00 AM) with the mockup's numbers.
 */
import 'react-native-gesture-handler/jestSetup';
import { agencyId, invoicesOf, sampleDeps } from '@/features/testing/sampleDb';
import { getRateProfile, setRateProfile } from '@/db/repos/agencies';
import { press, renderScreen, texts } from '@/features/testing/render';
import { getInvoice } from '@/db/repos/invoices';
import { reopenInvoice } from '@/services/invoicing';
import { jobsOnInvoice } from '@/db/repos/jobs';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';

import { InvoiceDetailScreen } from '../screens/InvoiceDetailScreen';
import { InvoicesScreen } from '../screens/InvoicesScreen';
import { PaymentSheet } from '../screens/PaymentSheet';
import { ReconScreen } from '../screens/ReconScreen';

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
jest.mock('@shopify/flash-list', () => ({ FlashList: jest.requireActual('react-native').FlatList }));
jest.mock('@/services/clock', () => ({ useClock: () => new Date(2026, 11, 2, 10, 0) }));
jest.mock('@/files', () => ({ invoiceFiles: { exists: () => false, deleteInvoicePdf: jest.fn(), uri: (p: string) => p } }));
jest.mock('@/pdf/native', () => ({ invoicePdf: { make: jest.fn(() => new Promise(() => {})), share: jest.fn(), email: jest.fn() } }));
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

it('S-11 Invoices: strip, groups, rows', async () => {
  const root = await renderScreen(<InvoicesScreen />);
  const all = texts(root.container).join('|');
  for (const s of ['Invoices', 'Outstanding', '$1,056.00', 'Overdue', '$637.50', 'Lakeside Interpreting', 'Draft · Nov 16–29', '$978.00', '7 jobs']) {
    expect(all).toContain(s);
  }
  expect(all).toContain('MLLS-6 · Oct 2026');
  expect(all).toContain('16 days overdue');
  expect(all).toContain('Bridge Access Network');
  expect(all).toContain('Agency portal');
  await press(root, 'Nov 16–30');
  expect(mockPush).toHaveBeenCalledWith(expect.stringMatching(/^\/recon\/\d+$/));
});

it('S-11 empty state', async () => {
  mockDb.current = makeTestDb();
  const root = await renderScreen(<InvoicesScreen />);
  const all = texts(root.container).join('|');
  expect(all).toContain('No invoices yet');
  expect(all).toContain('Complete a job and Terpbook starts the agency’s invoice for you.');
});

it('S-12 Draft (Lakeside Nov 16–29): header, lines, explanation, buttons', async () => {
  const draft = invoicesOf(mockDb.current!, 'Lakeside')[1];
  mockParams.current = { id: String(draft.id) };
  const root = await renderScreen(<InvoiceDetailScreen />);
  const all = texts(root.container).join('|');
  for (const s of [
    'Ready to send',
    'Draft',
    'Nov 16–29, 2026 · 7 jobs',
    'Set when you mark it sent',
    'Net 30',
    'LKS-101 when finalized',
    '$978.00',
    'Services',
    '$945.00',
    'Minimum applied',
    'Late cancel 100%',
    'Explanation of charges',
    'Include on PDF',
    'Nov 17 — worked 1 h 10 min; Lakeside bills a 2-hour minimum.',
    'Review & send',
    'Add a job',
    'Invoice note',
  ]) {
    expect(all).toContain(s);
  }
  await press(root, 'Add a job');
  expect(mockPush).toHaveBeenCalledWith(`/jobs/new?agencyId=${draft.agencyId}&done=1`);
});

it('S-12 Draft with a pay schedule and a submit deadline: Terms and "Send by" follow the profile', async () => {
  const db = mockDb.current!;
  const id = agencyId(db, 'Lakeside');
  const rules = getRateProfile(db, id);
  setRateProfile(db, id, { ...rules, billing: { ...rules.billing, paySchedule: { kind: 'twice_monthly' }, submitWithinDays: 16 } });
  const draft = invoicesOf(db, 'Lakeside')[1];
  mockParams.current = { id: String(draft.id) };
  const root = await renderScreen(<InvoiceDetailScreen />);
  const all = texts(root.container).join('|');
  expect(all).toContain('15th & last day');
  expect(all).not.toContain('Net 30');
  expect(all).toContain('Send by Thu, Dec 3 · 1 day left');
  setRateProfile(db, id, { ...rules, billing: { ...rules.billing, submitWithinDays: 10 } });
  const past = await renderScreen(<InvoiceDetailScreen />);
  expect(texts(past.container).join('|')).toContain('Past the agency’s 10-day window — ask the agency before sending');
  setRateProfile(db, id, rules);
});

it('S-12 Partially paid LKS-100: payments, possible cuts, close as short-paid', async () => {
  mockParams.current = { id: String(invoicesOf(mockDb.current!, 'Lakeside')[0].id) };
  const root = await renderScreen(<InvoiceDetailScreen />);
  const all = texts(root.container).join('|');
  for (const s of [
    'Partially paid',
    'LKS-100',
    'Wed, Dec 16 · in 14 days',
    'Sat, Nov 28',
    'Direct deposit',
    'Paid $727.50',
    'Outstanding $120.00',
    'Possible cuts · $120.00 short',
    'Nov 9 · Medical · No-show',
    'Matches the shortfall',
    'Often disputed',
    'Ask Lakeside which line they didn’t pay, or close as short-paid.',
    'Record payment',
    'Share PDF again',
    'Reopen to edit',
    'Close as short-paid',
  ]) {
    expect(all).toContain(s);
  }
});

it('S-12 Overdue MLLS-6: banner', async () => {
  mockParams.current = { id: String(invoicesOf(mockDb.current!, 'Metro')[0].id) };
  const root = await renderScreen(<InvoiceDetailScreen />);
  const all = texts(root.container).join('|');
  expect(all).toContain('16 days overdue. $637.50 was due Mon, Nov 16.');
  expect(all).toContain('Mon, Nov 16 · Net 15');
  expect(all).toContain('No payments yet.');
  expect(all).not.toContain('Close as short-paid');
});

it('S-14 Record payment: amount defaults to the outstanding', async () => {
  mockParams.current = { id: String(invoicesOf(mockDb.current!, 'Lakeside')[0].id) };
  const root = await renderScreen(<PaymentSheet />);
  const all = texts(root.container).join('|');
  expect(all).toContain('LKS-100 · $120.00 outstanding');
  expect(all).toContain('Direct deposit');
  const values = root.container.queryAll((n) => n.type === 'TextInput').map((n) => n.props.value);
  expect(values[0]).toBe('120.00');
});

it('S-15 Portal period (Bridge Nov 16–30)', async () => {
  mockParams.current = { id: String(invoicesOf(mockDb.current!, 'Bridge')[1].id) };
  const root = await renderScreen(<ReconScreen />);
  const all = texts(root.container).join('|');
  for (const s of [
    'Bridge Access Network uses its own portal. Submit these jobs there, then compare what they pay.',
    'Submitted',
    'Nov 16–30, 2026',
    'Reconciliation period · 4 jobs',
    'Tue, Dec 1',
    'Thu, Dec 31 · in 29 days',
    'Expected',
    '$298.50',
    'Late cancel 100%',
    'Record payment',
    'Copy summary',
    'Reopen',
    'Edit submission',
  ]) {
    expect(all).toContain(s);
  }
});

it('S-15 shows "N of M jobs entered in the portal", per-line state, and Mark all as entered', async () => {
  const period = invoicesOf(mockDb.current!, 'Bridge')[1];
  mockParams.current = { id: String(period.id) };
  const root = await renderScreen(<ReconScreen />);
  let all = texts(root.container).join('|');
  expect(all).toContain('0 of 4 jobs entered in the portal');
  expect(all).toContain('Mark all as entered');
  expect(all).toContain('Not entered yet');
  expect(all).not.toContain('Entered in portal ·');

  await press(root, 'Mark all as entered');
  expect(jobsOnInvoice(mockDb.current!, period.id).map((j) => j.portalEnteredOn)).toEqual(['2026-12-02', '2026-12-02', '2026-12-02', '2026-12-02']);
  // The period stays Submitted: bookkeeping never reopens or edits it.
  expect(getInvoice(mockDb.current!, period.id)!.status).toBe('submitted');

  // Re-render with the entered jobs (the live listener is mocked out here).
  const again = await renderScreen(<ReconScreen />);
  all = texts(again.container).join('|');
  expect(all).toContain('4 of 4 jobs entered in the portal');
  expect(all).not.toContain('Mark all as entered');
  expect(all).toContain('Entered in portal · Dec 2');
  expect(all).not.toContain('Not entered yet');
});

it('S-15 Mark as submitted warns about jobs not entered yet, without blocking', async () => {
  const deps = sampleDeps();
  mockDb.current = deps.db;
  const open = invoicesOf(deps.db, 'Bridge')[1];
  reopenInvoice(deps, open.id); // back to an open period
  mockParams.current = { id: String(open.id) };
  const root = await renderScreen(<ReconScreen />);
  const n = jobsOnInvoice(mockDb.current!, open.id).length;
  await press(root, 'Mark as submitted');
  const all = texts(root.container).join('|');
  expect(all).toContain(n === 1 ? '1 job is not marked as entered yet.' : `${n} jobs are not marked as entered yet.`);
  expect(all).toContain('Submitted on');
});

it('S-12 with a portal id redirects to S-15', async () => {
  mockParams.current = { id: String(invoicesOf(mockDb.current!, 'Bridge')[1].id) };
  const root = await renderScreen(<InvoiceDetailScreen />);
  expect(texts(root.container).join('')).toMatch(/^redirect:\/recon\/\d+$/);
});
