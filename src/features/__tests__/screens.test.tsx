/**
 * S2 screens render with the §8 sample data at Wed Dec 2, 2026 10:00 AM, in both themes, and show what the mockups show
 * (02 Today, 03 Job form, 04 Complete / Expense / Close job, 05 Job detail, 06 Jobs). Renderer: `test-renderer`.
 */
import { act, type ReactElement } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer';

import { db } from '@/db/client';
import { listAgencies } from '@/db/repos/agencies';
import { getJob, listJobs } from '@/db/repos/jobs';
import { loadSampleData } from '@/sample/load';
import { engine } from '@/services/engine';
import { jobLock } from '@/services/jobs';
import { ThemeProvider, type Scheme } from '@/theme';

import { CompleteSheet } from '../jobs/screens/CompleteSheet';
import { ExpenseSheet } from '../jobs/screens/ExpenseSheet';
import { JobDetailScreen } from '../jobs/screens/JobDetailScreen';
import { JobFormScreen } from '../jobs/screens/JobFormScreen';
import { JobsScreen } from '../jobs/screens/JobsScreen';
import { OutcomeSheet } from '../jobs/screens/OutcomeSheet';
import { TodayScreen } from '../today/TodayScreen';

jest.mock('@/db/client', () => {
  const { makeTestDb } = jest.requireActual('@/db/testing/testDb');
  return { db: makeTestDb(), expoDb: {}, sqlite: {}, DB_NAME: 'test.db' };
});
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ migrate: jest.fn() }));
jest.mock('../../../drizzle/migrations', () => ({ __esModule: true, default: {} }));
jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: () => ({ remove: () => {} }) }));
jest.mock('@/files', () => ({ invoiceFiles: { deleteInvoicePdf: jest.fn() } }));
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ __esModule: true, default: ({ children }: { children: unknown }) => children }));
// FlashList ships ES modules that Jest's transformIgnorePatterns (package.json) don't compile: a FlatList stands in,
// drawing every item (Today is a FlashList since perf4; a FlatList draws 10 items, then more as it is scrolled).
jest.mock('@shopify/flash-list', () => {
  const { FlatList } = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return { FlashList: (p: object) => createElement(FlatList, { initialNumToRender: 1000, ...p }) };
});
const mockRouter = { back: jest.fn(), push: jest.fn(), navigate: jest.fn(), dismissAll: jest.fn() };
jest.mock('@/services/router', () => ({ router: mockRouter }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  usePreventRemove: jest.fn(),
  useFocusEffect: jest.fn(),
  router: mockRouter,
  useRouter: () => mockRouter,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/ui', () => {
  const actual = jest.requireActual('@/ui');
  // The Modal bottom sheet needs native gestures; its content is what matters here.
  return { ...actual, Sheet: ({ visible, children, footer }: { visible: boolean; children: unknown; footer?: unknown }) => (visible ? [children, footer] : null) };
});

beforeAll(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 10, 0), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  loadSampleData({ db, engine, today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' });
});
afterAll(() => jest.useRealTimers());

const roots: Root[] = [];
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
});

async function render(el: ReactElement, scheme: Scheme = 'light') {
  const root = createRoot();
  roots.push(root);
  await act(async () => {
    root.render(<ThemeProvider preference={scheme}>{el}</ThemeProvider>);
  });
  return root;
}

function texts(node: TestInstance): string {
  const out: string[] = [];
  const walk = (n: TestInstance | string) => {
    if (typeof n === 'string') out.push(n);
    else n.children.forEach(walk);
  };
  walk(node);
  return out.join('|');
}

/**
 * test-renderer only keeps host views: a Pressable's host gets RN Pressability's handlers, and `onClick` (the
 * accessibility click path) calls `onPress` — the same as a TalkBack / VoiceOver activation.
 */
function press(node: TestInstance) {
  const ev = { nativeEvent: {}, currentTarget: 1, target: 1, stopPropagation: () => {} };
  node.props.onClick(ev);
}

const jobAt = (start: string) => listJobs(db).find((j) => j.bookedStart === start)!.id;

describe.each(['light', 'dark'] as const)('S-02 Today (%s)', (scheme) => {
  it('shows the sample day (§8.3)', async () => {
    const root = await render(<TodayScreen />, scheme);
    const s = texts(root.container);
    for (const want of [
      'Wednesday, Dec 2',
      'Sample data is loaded',
      'Needs closing',
      'Tue, Dec 1 · 10:00 AM – 12:00 PM · Community',
      '#LKS-55790',
      'Wed, Dec 2 · 8:00 – 9:00 AM · Educational',
      '1:00 – 3:00 PM · Medical',
      '#LKS-55821',
      'Next 7 days',
      'Thu, Dec 3 · 9:00 AM – 12:00 PM · Legal',
      '$255.00',
      'Sat, Dec 5 · 8:00 AM – 12:00 PM',
      '$978.00',
      'Nov 16–29',
      '$1,076.42',
      'Nov 2026',
      'MLLS-6 · 16 days overdue',
      '$328.13',
      'of $937.50 received',
      'Taxes 25%',
      '$234.38',
      'Retirement 10%',
      '$93.75',
      'Terpbook does math, not tax advice.',
    ]) {
      expect(s).toContain(want);
    }
  });

  // perf4: Today is a FlashList of blocks — same order as the old ScrollView body (checked line by line on the large
  // dataset when it was made), each card / row once.
  it('keeps the order of the sections and draws each job once', async () => {
    const root = await render(<TodayScreen />, scheme);
    const s = texts(root.container);
    const at = (x: string) => s.indexOf(x);
    const order = ['Sample data is loaded', 'Needs closing', '#LKS-55790', '1:00 – 3:00 PM · Medical', 'Next 7 days', 'Thu, Dec 3 · 9:00 AM – 12:00 PM · Legal', 'Invoices', 'Nov 16–29', 'MLLS-6 · 16 days overdue', '$328.13'];
    for (let i = 1; i < order.length; i++) expect(at(order[i - 1]!)).toBeLessThan(at(order[i]!));
    expect(s.split('#LKS-55790').length).toBe(2);
    expect(s.split('Thu, Dec 3 · 9:00 AM – 12:00 PM · Legal').length).toBe(2);
  });
});

describe('S-07 Jobs', () => {
  it('Past: grouped by day, needs-closing estimates and outcome chips (mockup 06)', async () => {
    const root = await render(<JobsScreen segment="past" />);
    const s = texts(root.container);
    expect(root.container.queryAll((n) => n.props.placeholder === 'Search job #')).toHaveLength(1);
    for (const want of ['Wed, Dec 2', 'Bridge Access Network', '$45.00', 'Tue, Dec 1', '$110.00', '$199.57', 'Mon, Nov 30', 'Cancelled — billable', 'Cancelled — not billable', 'Needs closing']) {
      expect(s).toContain(want);
    }
    expect(s.indexOf('Wed, Dec 2')).toBeLessThan(s.indexOf('Tue, Dec 1'));
  });

  it('Upcoming + a status with no match → empty state with Clear filters', async () => {
    const root = await render(<JobsScreen segment="upcoming" />);
    expect(texts(root.container)).toContain('Thu, Dec 3');
    const chip = root.container.queryAll((n) => n.props.accessibilityRole === 'checkbox' && n.props.accessibilityLabel === 'No-show')[0]!;
    await act(async () => press(chip));
    const s = texts(root.container);
    expect(s).toContain('No jobs match these filters.');
    expect(s).toContain('Clear filters');
  });
});

describe('S-06 Job detail', () => {
  it('L1: how it was billed, on the Lakeside draft', async () => {
    const root = await render(<JobDetailScreen jobId={jobAt('2026-11-17T09:00')} />);
    const s = texts(root.container);
    for (const want of ['Lakeside Interpreting', 'Completed', 'Tue, Nov 17, 2026', '9:00 – 10:00 AM', '9:00 – 10:10 AM', 'Worked 1 h 10 min', 'Raised to 2.0 h', '2.0 h × $60.00', '$120.00', 'Lakeside draft · Nov 16–29', 'Ready to send', 'Change outcome']) {
      expect(s).toContain(want);
    }
  });

  it('history job on a submitted portal period is locked too', async () => {
    // Two history jobs start Nov 9 9:00 AM: Lakeside's no-show (LKS-100) and Bridge's (portal period Nov 1–15).
    const id = listJobs(db).find((j) => j.bookedStart === '2026-11-09T09:00' && j.status === 'completed')!.id;
    const s = texts((await render(<JobDetailScreen jobId={id} />)).container);
    expect(s).toContain('On a submitted portal period.');
    expect(s).not.toContain('Change outcome');
  });

  it('history job on LKS-100 is locked', async () => {
    const id = listJobs(db).find((j) => j.bookedStart === '2026-11-09T09:00' && j.status === 'no_show')!.id;
    const root = await render(<JobDetailScreen jobId={id} />);
    const s = texts(root.container);
    expect(s).toContain('On sent invoice LKS-100.');
    expect(s).toContain('Reopen the invoice to edit this job.');
    expect(s).toContain('Open invoice');
    expect(s).not.toContain('Change outcome');
  });

  const pressLabel = async (root: Root, label: string) => {
    const hit = root.container.queryAll((n) => typeof n.props.onClick === 'function' && texts(n).includes(label));
    await act(async () => press(hit.at(-1)!));
  };

  it('E2: a job that ran over shows the card; Mark as told stores the time, Undo clears it', async () => {
    // Lakeside Nov 17: booked 9:00–10:00, actual 9:00–10:10 → 10 min over.
    const id = jobAt('2026-11-17T09:00');
    let root = await render(<JobDetailScreen jobId={id} />);
    expect(texts(root.container)).toContain('This job ran 10 min over the booked time. Some agencies only pay the extra time if you tell them the same day.');
    await pressLabel(root, 'Mark as told');
    expect(getJob(db, id)!.overrunToldAt).toBe('2026-12-02T10:00');
    root = await render(<JobDetailScreen jobId={id} />);
    expect(texts(root.container)).toContain('Told the agency on Dec 2 · 10:00 AM');
    expect(texts(root.container)).not.toContain('Mark as told');
    await pressLabel(root, 'Undo');
    expect(getJob(db, id)!.overrunToldAt).toBeNull();
  });

  it('E2: no card for a job on time, and none for a W-2 shift', async () => {
    const onTime = listJobs(db).find((j) => j.status === 'completed' && j.w2Id === null && j.actualEnd === j.bookedEnd)!;
    expect(texts((await render(<JobDetailScreen jobId={onTime.id} />)).container)).not.toContain('over the booked time');
    expect(texts((await render(<JobDetailScreen jobId={jobAt('2026-11-29T08:00')} />)).container)).not.toContain('Mark as told');
  });

  it('G: a portal agency job (even on a submitted period) has the Entered switch; an invoice agency job has none', async () => {
    const bridge = listAgencies(db).find((x) => x.isPortal)!;
    const full = listJobs(db).filter((j) => j.agencyId === bridge.id && j.status === 'completed').map((j) => getJob(db, j.id)!).find((j) => j.billing?.billable)!;
    const job = full;
    expect(jobLock(db, job.id)).not.toBeNull();
    let root = await render(<JobDetailScreen jobId={job.id} />);
    expect(texts(root.container)).toContain('Entered in the agency portal');
    expect(texts(root.container)).toContain('Not entered yet');
    await pressLabel(root, 'Entered in the agency portal');
    const after = getJob(db, job.id)!;
    expect(after.portalEnteredOn).toBe('2026-12-02');
    expect(after.totalCents).toBe(full.totalCents);
    expect(after.billing).toEqual(full.billing);
    root = await render(<JobDetailScreen jobId={job.id} />);
    expect(texts(root.container)).toContain('Entered on Dec 2');
    await pressLabel(root, 'Entered in the agency portal');
    expect(getJob(db, job.id)!.portalEnteredOn).toBeNull();

    expect(texts((await render(<JobDetailScreen jobId={jobAt('2026-11-17T09:00')} />)).container)).not.toContain('Entered in the agency portal');
  });

  it('W-2 shift: hours × wage only', async () => {
    const root = await render(<JobDetailScreen jobId={jobAt('2026-11-29T08:00')} />, 'dark');
    const s = texts(root.container);
    expect(s).toContain('SignLink VRS');
    expect(s).toContain('Worked 4 h × $32.00');
    expect(s).toContain('Estimated, before taxes');
    expect(s).toContain('W-2 shifts aren’t invoiced or counted in set-aside — your employer withholds.');
  });
});

describe('S-03 Job form', () => {
  // New job at 10:00 → 11:00–1:00 PM today, Offered at = now: < 24 h notice, so Short notice is on ($60 + $15/h).
  it('new Upcoming job: live estimate, privacy line', async () => {
    const lakeside = listJobs(db).find((j) => j.jobNo === 'LKS-55821')!.agencyId!;
    const root = await render(<JobFormScreen agencyId={lakeside} />);
    const s = texts(root.container);
    for (const want of ['New job', 'Upcoming', 'Already done', 'Lakeside Interpreting', 'Agency job #', 'Team job', 'Lakeside pays $50.00/h for team jobs', 'Offered at', 'Used for short-notice surcharges.', 'Keep it general — no consumer names or health details.', 'Estimated', '2.0 h × $75.00', '$150.00']) {
      expect(s).toContain(want);
    }
  });

  it('duplicate job # → amber warning + Save anyway', async () => {
    const lakeside = listJobs(db).find((j) => j.jobNo === 'LKS-55821')!.agencyId!;
    const root = await render(<JobFormScreen agencyId={lakeside} />);
    const input = root.container.queryAll((n) => n.props.placeholder === 'e.g. LKS-55840')[0]!;
    await act(async () => input.props.onChangeText('LKS-55821'));
    expect(texts(root.container)).toContain('Job #LKS-55821 already exists on Dec 2');
    const save = root.container.queryAll((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === 'Save')[0]!;
    await act(async () => press(save));
    expect(texts(root.container)).toContain('Save anyway');
  });

  it('edit an upcoming job: Duplicate + Delete job', async () => {
    const root = await render(<JobFormScreen jobId={jobAt('2026-12-02T13:00')} />);
    const s = texts(root.container);
    expect(s).toContain('Edit job');
    expect(s).toContain('Duplicate');
    expect(s).toContain('Delete job');
    expect(s).not.toContain('Already done');
  });
});

describe('S-04 / S-04a / S-05 sheets', () => {
  it('Complete: booked times by default, live result', async () => {
    const root = await render(<CompleteSheet jobId={jobAt('2026-12-01T10:00')} />);
    const s = texts(root.container);
    for (const want of ['Complete job', 'Lakeside · Tue, Dec 1 · Booked 10:00 AM–12:00 PM', 'Actual start', '+15 min', 'Miles (round trip)', 'Surcharges', 'Auto · Off', '2 h worked →', '2.0 h billed', '$110.00', 'Add expense']) {
      expect(s).toContain(want);
    }
  });

  it('Close job — Cancelled shows the tiers; No-show the amount', async () => {
    const id = jobAt('2026-12-02T08:00');
    let root = await render(<OutcomeSheet jobId={id} outcome="cancelled" />);
    let s = texts(root.container);
    expect(s).toContain('Close job');
    expect(s).toContain('When were you told?');
    expect(s).toContain('Bridge tiers: 24 h+ free · under 24 h 100%');
    root = await render(<OutcomeSheet jobId={id} outcome="no_show" />);
    s = texts(root.container);
    expect(s).toContain('No-show: 100% of 1.0 h = $45.00');
    expect(s).toContain('Keep it general — no consumer names or health details.');
  });

  it('Add expense', async () => {
    const root = await render(<ExpenseSheet jobId={jobAt('2026-12-01T10:00')} expenseId={null} />);
    const s = texts(root.container);
    for (const want of ['Add expense', 'Parking', 'Tolls', 'Transit / rideshare', 'Amount', 'Agency reimburses', 'On — Lakeside reimburses parking & tolls. Goes on the invoice.']) {
      expect(s).toContain(want);
    }
  });
});
