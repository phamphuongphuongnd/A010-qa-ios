/**
 * Every S1 screen renders with the §8 sample data (light + dark, 100 % / 200 % text) and shows the mockup's words;
 * key buttons act on the database. Renderer: `test-renderer` (as src/ui/__tests__/render.test.tsx).
 */
import 'react-native-gesture-handler/jestSetup';
import { act, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createRoot, type TestInstance } from 'test-renderer';

import { ThemeProvider, type Scheme } from '@/theme';

import { db } from '@/db/client';
import { listAgencies } from '@/db/repos/agencies';
import { getSettings, updateSettings } from '@/db/repos/settings';
import { AGENCY_SECTIONS } from '@/routes';
import { loadSampleData } from '@/sample/load';
import { engine } from '@/services/engine';

import { AgenciesScreen } from '@/features/agencies/screens/AgenciesScreen';
import { AgencyScreen } from '@/features/agencies/screens/AgencyScreen';
import { SectionScreen } from '@/features/agencies/screens/SectionScreen';
import { W2Screen } from '@/features/agencies/screens/W2Screen';
import { CeuEntryScreen } from '@/features/ceu/screens/CeuEntryScreen';
import { CeuLogScreen } from '@/features/ceu/screens/CeuLogScreen';
import { OnboardingScreen } from '@/features/onboarding/screens/OnboardingScreen';
import { AboutScreen } from '../screens/AboutScreen';
import { BackupScreen } from '../screens/BackupScreen';
import { BusinessScreen } from '../screens/BusinessScreen';
import { DeleteAllScreen } from '../screens/DeleteAllScreen';
import { MoreScreen } from '../screens/MoreScreen';

jest.mock('@/db/client', () => ({ db: jest.requireActual('@/db/testing/testDb').makeTestDb(), DB_NAME: 'test.db' }));
jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: () => ({ remove: () => {} }) }));
jest.mock('expo-router', () => {
  const r = { back: jest.fn(), push: jest.fn(), dismissTo: jest.fn(), replace: jest.fn() };
  return { usePreventRemove: jest.fn(), useFocusEffect: jest.fn(), router: r, useRouter: () => r, useLocalSearchParams: () => ({}) };
});
const mockWin = { width: 390, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWin.width, height: 844, scale: 2, fontScale: mockWin.fontScale }),
}));

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function render(el: ReactElement, scheme: Scheme = 'light') {
  const root = createRoot();
  await act(async () => {
    root.render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ThemeProvider preference={scheme}>{el}</ThemeProvider>
      </SafeAreaProvider>,
    );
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

const byTestId = (node: TestInstance, id: string) => node.queryAll((n) => n.props.testID === id && typeof n.props.onClick === 'function')[0];
const press = async (node: TestInstance, id: string) => {
  const el = byTestId(node, id);
  if (!el) throw new Error(`no ${id}`);
  await act(async () => el.props.onClick({ nativeEvent: {}, persist: () => {}, isDefaultPrevented: () => false, stopPropagation: () => {} }));
};

let lakeside = 0;
beforeAll(() => {
  loadSampleData({ db, engine, today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' });
  lakeside = listAgencies(db).find((a) => a.name === 'Lakeside Interpreting')!.id;
});

describe.each([
  ['light', 1],
  ['dark', 2],
] as const)('%s theme, text ×%s', (scheme, scale) => {
  beforeEach(() => {
    mockWin.fontScale = scale;
  });

  it('S-01 onboarding pages', async () => {
    const r = await render(<OnboardingScreen />, scheme);
    expect(texts(r.container)).toContain('Every agency’s rules, applied for you.');
    await press(r.container, 'onboarding-skip');
    const t = texts(r.container);
    expect(t).toContain('Private by design.');
    expect(t).toContain('Set up my first agency');
    expect(t).toContain('Explore with sample data');
  });

  it('S-08 agencies & employers', async () => {
    const t = texts((await render(<AgenciesScreen />, scheme)).container);
    for (const s of ['Lakeside Interpreting', '$55/h · 2 h min · Every 2 weeks, Net 30', 'W-2 employers', 'SignLink VRS', 'Agency portal']) expect(t).toContain(s);
  });

  it('S-09 Lakeside: plain English, six pages, Try a job', async () => {
    const r = await render(<AgencyScreen agencyId={lakeside} />, scheme);
    const t = texts(r.container);
    expect(t).toContain('$55/h · Medical $60 · Legal $70 · Team $50/h · 2-hour minimum, rounded up to 15 min');
    expect(t).toContain('Every 2 weeks · Net 30 · LKS-101 next');
    expect(t).toContain('Try a job');
    expect(t).toContain('Archive agency');
    expect(t).toContain('Delete is available only for agencies with no jobs.');
    await act(async () => r.unmount());
  });

  it.each(AGENCY_SECTIONS)('S-09 page %s', async (section) => {
    const r = await render(<SectionScreen agencyId={lakeside} section={section} />, scheme);
    expect(texts(r.container).length).toBeGreaterThan(20);
    await act(async () => r.unmount());
  });

  it('S-09f asks how the agency pays and about the submit deadline', async () => {
    const r = await render(<SectionScreen agencyId={lakeside} section="invoicing" />, scheme);
    const t = texts(r.container);
    for (const s of ['This agency uses its own portal', 'How does this agency pay?', 'Net days', 'Twice a month (15th and last day)', 'Weekly', 'Payment terms', 'Agency has a deadline to submit jobs']) {
      expect(t).toContain(s);
    }
    expect(t).not.toContain('Agency’s deadline to submit (days after the job)'); // only once the switch is on
    await act(async () => r.unmount());
  });

  it('S-10, S-18, S-18a, S-19, S-20, S-22, S-23, S-24', async () => {
    const w2 = texts((await render(<W2Screen w2Id={1} />, scheme)).container);
    expect(w2).toContain('Hours and estimated pay only. No invoices, not counted in set-aside.');
    const ceu = texts((await render(<CeuLogScreen />, scheme)).container);
    expect(ceu).toContain('2.0 of 8.0 CEUs');
    expect(ceu).toContain('Ethics in Medical Settings');
    expect(texts((await render(<CeuEntryScreen entryId={null} />, scheme)).container)).toContain('PS — Professional');
    const more = texts((await render(<MoreScreen />, scheme)).container);
    for (const s of ['Agencies & employers', 'Set-aside', '25% · 10%', 'Remove sample data', 'Delete all data']) expect(more).toContain(s);
    expect(texts((await render(<BusinessScreen />, scheme)).container)).toContain('Use an EIN — don’t put your Social Security number on invoices.');
    expect(texts((await render(<BackupScreen />, scheme)).container)).toContain('Restore from backup');
    expect(texts((await render(<AboutScreen />, scheme)).container)).toContain('Not tax or legal advice.');
    expect(texts((await render(<DeleteAllScreen />, scheme)).container)).toContain('Back up first');
  });
});

describe('actions', () => {
  it('a new agency saves with §5.1 defaults after a name; Save without a name shows the error', async () => {
    mockWin.fontScale = 1;
    const before = listAgencies(db).length;
    const r = await render(<AgencyScreen agencyId={null} />);
    await press(r.container, 'agency-save');
    expect(texts(r.container)).toContain('Enter a name');
    const name = r.container.queryAll((n) => n.props.testID === 'agency-name' && typeof n.props.onChangeText === 'function')[0];
    await act(async () => name.props.onChangeText('River Valley Interpreting'));
    await press(r.container, 'agency-save');
    const created = listAgencies(db);
    expect(created).toHaveLength(before + 1);
    expect(created.find((a) => a.name === 'River Valley Interpreting')).toBeDefined();
    expect(jest.requireMock<{ router: { back: jest.Mock } }>('expo-router').router.back).toHaveBeenCalled();
    await act(async () => r.unmount());
  });

  it('More › Appearance sets the theme', async () => {
    const r = await render(<MoreScreen />);
    await press(r.container, 'more-appearance');
    await press(r.container, 'theme-dark');
    expect(getSettings(db).theme).toBe('dark');
    updateSettings(db, { theme: 'system' });
  });
});
