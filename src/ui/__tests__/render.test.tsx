/**
 * The main UI kit components render in both themes and at 100 % / 200 % text, with the right theme colours, and the
 * text-size layouts switch where product.md §5.0 says (billing table → vertical cards from 130 %).
 * Renderer: `test-renderer` (the React 19 replacement for react-test-renderer that jest-expo ships).
 */
import { act, type ReactElement } from 'react';
import * as RN from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { palettes, ThemeProvider, type Scheme } from '@/theme';

import {
  AgencyName,
  Banner,
  BillingBreakdown,
  Button,
  CHIP_STATUSES,
  Callout,
  ConfirmDialog,
  DialogCard,
  EmptyState,
  InvoiceLine,
  InvoiceRow,
  JobCard,
  JobRow,
  LineGroup,
  ListGroup,
  ListRow,
  CompactSheetFooter,
  LiveTotal,
  MilesField,
  MoneyField,
  NavBar,
  Segmented,
  SheetSurface,
  SnackbarCard,
  StatusChip,
  Stepper,
  SummaryStrip,
  SwitchRow,
  TextField,
  TimeField,
  TitleBar,
  TotalRow,
  type BillingStep,
  type ButtonState,
} from '..';

jest.mock('expo-router', () => ({
  usePreventRemove: jest.fn(),
  useFocusEffect: jest.fn(),
  router: { back: jest.fn(), push: jest.fn() },
  useRouter: () => ({ back: jest.fn() }),
}));

const mockWin = { width: 390, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWin.width, height: 844, scale: 2, fontScale: mockWin.fontScale }),
}));

async function render(el: ReactElement, scheme: Scheme) {
  const root = createRoot();
  await act(async () => {
    root.render(<ThemeProvider preference={scheme}>{el}</ThemeProvider>);
  });
  return root;
}

/** All text of a tree, in order. */
function texts(node: TestInstance): string[] {
  const out: string[] = [];
  const walk = (n: TestInstance | string) => {
    if (typeof n === 'string') out.push(n);
    else n.children.forEach(walk);
  };
  walk(node);
  return out;
}

const flat = (style: unknown) => RN.StyleSheet.flatten(style as RN.StyleProp<RN.ViewStyle>) ?? {};

/** Host Views whose flattened background is `color`. */
function withBackground(node: TestInstance, color: string): TestInstance[] {
  return node.queryAll((n) => n.type === 'View' && flat(n.props.style).backgroundColor === color);
}

const STEPS: BillingStep[] = [
  { icon: 'clock', text: 'Worked 1 h 10 min', detail: '9:00–10:10 AM' },
  { icon: 'arrow-r', text: 'Raised to 2.0 h', detail: '2-hour minimum' },
  { icon: 'check', text: '2.0 h × $60.00', value: '$120.00', calc: true },
];

function Kit() {
  const states: ButtonState[] = ['default', 'pressed', 'focused', 'disabled', 'loading'];
  return (
    <>
      <TitleBar title="Today" subtitle="Wednesday, Dec 2" />
      <NavBar title="Lakeside Interpreting" onBack={() => {}} />
      {states.map((s) => (
        <Button key={s} state={s} label={`Primary ${s}`} onPress={() => {}} />
      ))}
      <Button variant="secondary" label="Cancelled" />
      <Button variant="tonal" size="sm" icon="check" label="Complete" />
      <Button variant="dangerGhost" icon="trash" label="Delete job" />
      {CHIP_STATUSES.map((s) => (
        <StatusChip key={s} status={s} />
      ))}
      <AgencyName name="SignLink VRS" color="slate" w2 />
      <JobCard
        agencyName="Lakeside Interpreting"
        agencyColor="blue"
        when="Tue, Dec 1 · 10:00 AM – 12:00 PM · Community"
        status="needs_closing"
        jobNumber="LKS-55790"
        onComplete={() => {}}
        onCancelled={() => {}}
        onNoShow={() => {}}
      />
      <JobCard agencyName="Lakeside Interpreting" agencyColor="blue" when="1:00 – 3:00 PM · Medical" status="upcoming" amount="$120.00" est />
      <ListGroup>
        <JobRow agencyName="Metro Legal Language Services" agencyColor="purple" when="9:00 – 11:00 AM · Legal" status="completed" amount="$199.57" />
        <InvoiceRow title="MLLS-6 · Oct 2026" amount="$637.50" status="overdue" note="16 days overdue" noteTone="alert" />
        <ListRow title="Appearance" value="System" onPress={() => {}} />
        <SwitchRow title="Overdue invoices" value onChange={() => {}} />
      </ListGroup>
      <SummaryStrip
        cells={[
          { label: 'Outstanding', value: '$1,056.00' },
          { label: 'Overdue', value: '$637.50', icon: 'bang', tone: 'alert' },
        ]}
      />
      <LineGroup label="Services" amount="$240.00" />
      <InvoiceLine first title="Nov 23" kind="Medical" detail="#LKS-55671 · 2.0 h × $60.00" amount="$120.00" tags={[{ label: 'No-show', tone: 'warn' }]} note="Agency confirmed." />
      <TotalRow left="Paid $0.00" right="Outstanding $240.00" />
      <BillingBreakdown steps={STEPS} total="$120.00" rulesDate="Nov 17, 2026" onViewRules={() => {}} />
      <MoneyField label="Amount" cents={1200} onChangeCents={() => {}} />
      <MilesField label="Miles" tenths={125} onChangeTenths={() => {}} />
      <TimeField label="Actual end" value={610} onChange={() => {}} error="End must be after start" />
      <TextField label="Note" optional multiline value="ok" maxLength={200} showCount privacy />
      <Segmented options={[{ value: 'a', label: 'Upcoming' }, { value: 'b', label: 'Already done' }]} value="a" onChange={() => {}} />
      <Stepper label="Team" value={2} onChange={() => {}} />
      <SheetSurface title="Complete job" onClose={() => {}}>
        <LiveTotal value="$120.00">2.0 h billed</LiveTotal>
      </SheetSurface>
      <DialogCard title="Close LKS-100 with $120.00 unpaid?" confirmLabel="Close" destructive onCancel={() => {}} onConfirm={() => {}} />
      <ConfirmDialog visible={false} title="x" confirmLabel="y" onCancel={() => {}} onConfirm={() => {}} />
      <SnackbarCard message="Added to Lakeside invoice (Nov 16–29)" actions={[{ label: 'Undo', onPress: () => {} }]} />
      <Banner icon="cloud" title="Back up your data" detail="Last backup 34 days ago" actionLabel="Back up" />
      <Callout tone="alert">16 days overdue.</Callout>
      <EmptyState title="No jobs match these filters." actionLabel="Clear filters" />
    </>
  );
}

describe.each<[Scheme, number]>([
  ['light', 1],
  ['dark', 1],
  ['light', 2],
  ['dark', 2],
])('UI kit — %s theme, text ×%d', (scheme, scale) => {
  beforeEach(() => {
    mockWin.fontScale = scale;
    mockWin.width = 390;
  });

  it('renders every main component with its words', async () => {
    const root = await render(<Kit />, scheme);
    const all = texts(root.container).join('|');
    const words = ['Today', 'Needs closing', 'Cancelled — billable', 'Agency portal', 'W-2', '#LKS-55790', 'est.', 'Total', 'Rules as of Nov 17, 2026', 'mi', '10:10 AM', 'End must be after start', '2 / 200', 'Keep it general — no consumer names or health details.', 'Undo', 'No jobs match these filters.'];
    for (const w of words) expect(all).toContain(w);
    // Inputs show their value as a prop: money "12.00" (2 decimals), miles "12.5" (1 decimal).
    const values = root.container.queryAll((n) => n.type === 'TextInput').map((n) => n.props.value);
    expect(values).toEqual(expect.arrayContaining(['12.00', '12.5', 'ok']));
  });

  it('paints with this theme’s tokens (primary button, chips, snackbar)', async () => {
    const c = palettes[scheme];
    const root = await render(<Kit />, scheme);
    expect(withBackground(root.container, c.brand).length).toBeGreaterThan(0);
    expect(withBackground(root.container, c.brandPressed).length).toBeGreaterThan(0); // forced pressed state
    expect(withBackground(root.container, c.statusAlertBg).length).toBeGreaterThan(0);
    expect(withBackground(root.container, c.statusPortalBg).length).toBeGreaterThan(0);
    expect(withBackground(root.container, c.inverseSurface).length).toBe(1);
    // The other theme's surface never leaks in.
    const other = palettes[scheme === 'light' ? 'dark' : 'light'];
    expect(withBackground(root.container, other.surfaceRaised)).toHaveLength(0);
  });
});

describe('status chips', () => {
  it('always icon + words, each status its own words', async () => {
    const root = await render(
      <>
        {CHIP_STATUSES.map((s) => (
          <StatusChip key={s} status={s} />
        ))}
      </>,
      'light',
    );
    const labels = texts(root.container);
    expect(new Set(labels).size).toBe(CHIP_STATUSES.length); // icons may repeat (✓ Paid / Completed), words never
    expect(root.container.queryAll((n) => n.type === 'RNSVGSvgView').length).toBe(CHIP_STATUSES.length);
  });
});

describe('billing breakdown layout follows text size (product.md §5.0)', () => {
  const rowOf = async (scale: number) => {
    mockWin.fontScale = scale;
    const root = await render(<BillingBreakdown steps={STEPS} total="$120.00" />, 'light');
    // The step body holding words + value: row below 130 %, column (value under the words) from 130 %.
    const bodies = root.container.queryAll((n) => n.type === 'View' && flat(n.props.style).flex === 1 && [2, 10].includes(flat(n.props.style).gap as number));
    return bodies.map((b) => flat(b.props.style).flexDirection ?? 'column');
  };
  it('table below 130 %', async () => {
    expect(new Set(await rowOf(1.15))).toEqual(new Set(['row']));
  });
  it('vertical cards from 130 % (Android reports 1.2999999)', async () => {
    expect(new Set(await rowOf(1.2999999))).toEqual(new Set(['column']));
    expect(new Set(await rowOf(2))).toEqual(new Set(['column']));
  });
});

describe('job card quick actions', () => {
  it('one row on a normal phone, stacked at 200 % / 320 dp', async () => {
    const dir = async (w: number, s: number) => {
      mockWin.width = w;
      mockWin.fontScale = s;
      const root = await render(
        <JobCard agencyName="L" agencyColor="blue" when="x" status="needs_closing" onComplete={() => {}} onCancelled={() => {}} onNoShow={() => {}} />,
        'light',
      );
      const acts = root.container.queryAll((n) => n.type === 'View' && flat(n.props.style).marginTop === 14);
      return flat(acts[0]!.props.style).flexDirection;
    };
    expect(await dir(390, 1)).toBe('row');
    expect(await dir(390, 2)).toBe('column');
    expect(await dir(320, 1)).toBe('column');
  });

  it('B-04: stacks as soon as a label really wraps (measured), e.g. "Complet|e" at 393 dp', async () => {
    mockWin.width = 393;
    mockWin.fontScale = 1;
    const root = await render(
      <JobCard agencyName="L" agencyColor="blue" when="x" status="needs_closing" onComplete={() => {}} onCancelled={() => {}} onNoShow={() => {}} />,
      'light',
    );
    const rowOf = () => flat(root.container.queryAll((n) => n.type === 'View' && flat(n.props.style).marginTop === 14)[0]!.props.style).flexDirection;
    expect(rowOf()).toBe('row');
    const label = root.container.queryAll((n) => n.type === 'Text' && typeof n.props.onTextLayout === 'function')[0]!;
    await act(async () => {
      label.props.onTextLayout({ nativeEvent: { lines: [{}, {}] } }); // "Complet" / "e"
    });
    expect(rowOf()).toBe('column');
  });
});

describe('invoice lines at large text (B-06)', () => {
  const lineTop = async (scale: number) => {
    mockWin.width = 320;
    mockWin.fontScale = scale;
    const root = await render(<InvoiceLine title="Nov 23" detail="#LKS-13685 · 2.0 h × $60.00" amount="$120.00" />, 'light');
    // The row holding the texts and the amount is the one whose children are [texts view, amount text].
    const row = root.container.queryAll((n) => n.type === 'View' && flat(n.props.style).gap === 12 && flat(n.props.style).alignItems === 'flex-start' || (n.type === 'View' && flat(n.props.style).gap === 4 && flat(n.props.style).flexDirection === 'column'));
    return flat(row[0]!.props.style).flexDirection;
  };
  it('amount beside the texts below 150 %, under them from 150 %', async () => {
    expect(await lineTop(1)).toBe('row');
    expect(await lineTop(2)).toBe('column');
  });
  it('group label wraps its amount instead of breaking the word', async () => {
    const root = await render(<LineGroup label="Services" amount="$240.00" />, 'light');
    const v = root.container.queryAll((n) => n.type === 'View' && flat(n.props.style).flexWrap === 'wrap');
    expect(v.length).toBeGreaterThan(0);
  });
});

describe('LiveTotal with the keyboard up at large text (B-07)', () => {
  it('keeps only the amount in a compact footer, the explanation otherwise', async () => {
    mockWin.width = 320;
    mockWin.fontScale = 2;
    const full = await render(<LiveTotal value="$210.00">3 h 30 min worked</LiveTotal>, 'light');
    expect(texts(full.container).join('|')).toContain('3 h 30 min worked');
    const compact = await render(
      <CompactSheetFooter value={true}>
        <LiveTotal value="$210.00">3 h 30 min worked</LiveTotal>
      </CompactSheetFooter>,
      'light',
    );
    const all = texts(compact.container).join('|');
    expect(all).toContain('$210.00');
    expect(all).not.toContain('3 h 30 min worked');
  });
});
