/**
 * Item D screens: the S-03 "Special terms" card (collapsed / open with terms / hidden for W-2), the Unpaid break field and
 * its error on S-03 (Already done) and S-04, and the live result for a flat fee / rate for this job / break. Same sample
 * data and renderer as src/features/__tests__/screens.test.tsx; this file keeps the D tests apart from the other items'.
 */
import { eq } from 'drizzle-orm';
import { act, type ReactElement } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer';

import { db } from '@/db/client';
import { listJobs } from '@/db/repos/jobs';
import { jobs } from '@/db/schema';
import { loadSampleData } from '@/sample/load';
import { engine } from '@/services/engine';
import { ThemeProvider } from '@/theme';

import { CompleteSheet } from '../screens/CompleteSheet';
import { JobFormScreen } from '../screens/JobFormScreen';

jest.mock('@/db/client', () => {
  const { makeTestDb } = jest.requireActual('@/db/testing/testDb');
  return { db: makeTestDb(), expoDb: {}, sqlite: {}, DB_NAME: 'test.db' };
});
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ migrate: jest.fn() }));
jest.mock('../../../../drizzle/migrations', () => ({ __esModule: true, default: {} }));
jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: () => ({ remove: () => {} }) }));
jest.mock('@/files', () => ({ invoiceFiles: { deleteInvoicePdf: jest.fn() } }));
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ __esModule: true, default: ({ children }: { children: unknown }) => children }));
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

async function render(el: ReactElement) {
  const root = createRoot();
  roots.push(root);
  await act(async () => {
    root.render(<ThemeProvider preference="light">{el}</ThemeProvider>);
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

function press(node: TestInstance) {
  node.props.onClick({ nativeEvent: {}, currentTarget: 1, target: 1, stopPropagation: () => {} });
}

const BREAK_ERROR = 'The break can’t be as long as the job';
const jobAt = (start: string) => listJobs(db).find((j) => j.bookedStart === start)!.id;
const setJob = (id: number, patch: Partial<typeof jobs.$inferInsert>) => db.update(jobs).set(patch).where(eq(jobs.id, id)).run();
const input = (root: Root, label: string) => root.container.queryAll((n) => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function')[0]!;
const header = (root: Root) => root.container.queryAll((n) => n.props.accessibilityLabel === 'Special terms' && typeof n.props.onClick === 'function')[0]!;
const button = (root: Root, label: string) => root.container.queryAll((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === label)[0]!;

describe('S-03 Special terms card', () => {
  it('is collapsed on a job without terms and opens on tap', async () => {
    const root = await render(<JobFormScreen jobId={jobAt('2026-12-03T09:00')} />);
    let s = texts(root.container);
    expect(s).toContain('Special terms');
    expect(s).toContain('A different rate or a flat fee for this job');
    expect(s).not.toContain('Hourly rate for this job');
    await act(async () => press(header(root)));
    s = texts(root.container);
    for (const want of ['Hourly rate for this job', 'Flat fee for the service', 'Surcharges still add.', 'Replaces hours × rate and Surcharges.', 'Only for jobs where you agreed different terms with the agency.']) {
      expect(s).toContain(want);
    }
  });

  it('a rate typed on an Upcoming job changes the estimate; with a flat fee too, the flat fee wins', async () => {
    const root = await render(<JobFormScreen jobId={jobAt('2026-12-03T09:00')} />);
    await act(async () => press(header(root)));
    await act(async () => input(root, 'Hourly rate for this job, Optional').props.onChangeText('90'));
    let s = texts(root.container);
    expect(s).toContain('rate agreed for this job');
    expect(s).toContain('× $90.00');
    await act(async () => input(root, 'Flat fee for the service, Optional').props.onChangeText('400'));
    s = texts(root.container);
    expect(s).toContain('Both are filled — the flat fee wins and the hourly rate is not used.');
    expect(s).toContain('Flat fee');
    expect(s).toContain('$400.00');
    expect(s).not.toContain('0.0 h');
  });

  it('is open from the start when the job has terms, with a summary', async () => {
    const id = jobAt('2026-12-02T13:00');
    setJob(id, { flatFeeCents: 30000 });
    const root = await render(<JobFormScreen jobId={id} />);
    const s = texts(root.container);
    expect(s).toContain('Flat fee $300.00');
    expect(s).toContain('Flat fee for the service');
    expect(s).toContain('$300.00');
    expect(s).not.toContain('0.0 h');
  });

  it('is not on a W-2 shift', async () => {
    const root = await render(<JobFormScreen jobId={jobAt('2026-11-29T08:00')} />);
    const s = texts(root.container);
    expect(s).not.toContain('Special terms');
    expect(s).not.toContain('Unpaid break');
  });
});

describe('Unpaid break', () => {
  it('S-03 Already done: a break as long as the job is an error and Save does not go through', async () => {
    const lakeside = listJobs(db).find((j) => j.jobNo === 'LKS-55821')!.agencyId!;
    const root = await render(<JobFormScreen agencyId={lakeside} done />);
    expect(texts(root.container)).toContain('Unpaid break');
    // Already done starts as the two hours before now (8:00 – 10:00 AM): 120 min.
    await act(async () => input(root, 'Unpaid break, Optional').props.onChangeText('120'));
    await act(async () => press(button(root, 'Save as completed')));
    expect(texts(root.container)).toContain(BREAK_ERROR);
    expect(mockRouter.back).not.toHaveBeenCalled();
    await act(async () => input(root, 'Unpaid break, Optional').props.onChangeText('30'));
    expect(texts(root.container)).not.toContain(BREAK_ERROR);
  });

  it('S-03 Upcoming: no break field', async () => {
    const root = await render(<JobFormScreen jobId={jobAt('2026-12-03T09:00')} />);
    expect(texts(root.container)).not.toContain('Unpaid break');
  });

  it('S-04: the break comes off the worked time; as long as the job blocks Complete', async () => {
    const id = jobAt('2026-12-01T10:00'); // Lakeside, booked 10:00 AM – 12:00 PM, 2-hour minimum
    const root = await render(<CompleteSheet jobId={id} />);
    expect(texts(root.container)).toContain('Unpaid break');
    await act(async () => input(root, 'Unpaid break, Optional').props.onChangeText('30'));
    let s = texts(root.container);
    expect(s).toContain('1 h 30 min worked →');
    expect(s).toContain('− 30 min unpaid break');
    expect(button(root, 'Complete').props.accessibilityState?.disabled).toBeFalsy();
    await act(async () => input(root, 'Unpaid break, Optional').props.onChangeText('120'));
    s = texts(root.container);
    expect(s).toContain(BREAK_ERROR);
    expect(button(root, 'Complete').props.accessibilityState?.disabled).toBe(true);
  });

  it('S-04 on a flat-fee job: the live box says flat fee, not hours', async () => {
    const id = jobAt('2026-12-01T10:00');
    setJob(id, { flatFeeCents: 25000 });
    const root = await render(<CompleteSheet jobId={id} />);
    const s = texts(root.container);
    expect(s).toContain('flat fee');
    expect(s).toContain('$250.00');
    expect(s).not.toContain('2.0 h billed');
  });
});
