/**
 * iOS QA B6 / B7 (Pro Max, Accessibility XL; Android 200 % LB-02).
 * B6: an amount row stacks from 150 % so its note gets the whole width ("$120.00 outstanding" broke mid-word);
 *     SummaryStrip cells ask for more width at large text, so they stack instead of breaking "Outstanding".
 * B9: Segmented stacks from (width, text size, count); LiveTotal's amount never breaks and goes under the text.
 * B12: the Invoices / Reports / Jobs segmented controls stack at Pro Max AX-XL and Android 200 % ("Ope / n").
 * B10: the snackbar message gets the whole width at large text, its text is capped, a tap on it closes it.
 * B7: tab labels grow with the system text only up to 130 % (115 % under 360 wide), with the iOS screen-reader label.
 */
import { act } from 'react';
import * as RN from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { ThemeProvider } from '@/theme';

import { amountRowStacked, ButtonBar, ConfirmDialog, InvoiceRow, LiveTotal, NavBar, Segmented, segmentedLayout, segmentedStacked, SnackbarCard, SummaryStrip, tabA11yLabel, tabLabelMaxScale, useTabBarOptions } from '..';
import { NAV_TITLE_MAX_SCALE } from '../Layout';
import { SHEET_HEADER_MAX_SCALE, SheetHeader, SNACK_MAX_SCALE } from '../Overlays';

const mockWin = { width: 430, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWin.width, height: 932, scale: 3, fontScale: mockWin.fontScale }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const flat = (style: unknown) => RN.StyleSheet.flatten(style as RN.StyleProp<RN.ViewStyle>) ?? {};

async function render(el: React.ReactElement) {
  const root = createRoot();
  await act(async () => {
    root.render(<ThemeProvider preference="light">{el}</ThemeProvider>);
  });
  return root;
}

/** The pressable row: the host View carrying the accessibility label. */
const rowOf = (root: { container: TestInstance }) =>
  root.container.queryAll((n) => n.type === 'View' && typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Lakeside'))[0];

describe('amount rows (B6)', () => {
  it('stack from 150 % text (Android 1.4999 counts)', () => {
    expect(amountRowStacked(1)).toBe(false);
    expect(amountRowStacked(1.3)).toBe(false);
    expect(amountRowStacked(1.4999)).toBe(true);
    expect(amountRowStacked(2.35)).toBe(true);
  });

  it.each([
    [1, 'row'],
    [2.35, 'column'],
  ])('InvoiceRow at %s× text lays out as a %s', async (scale, direction) => {
    mockWin.fontScale = scale;
    const root = await render(<InvoiceRow title="Lakeside · Nov 16–29" amount="$637.50" status="sent" note="$120.00 outstanding" onPress={() => {}} />);
    expect(flat(rowOf(root).props.style).flexDirection ?? 'row').toBe(direction);
  });

  it('SummaryStrip cells ask for more width at large text', async () => {
    mockWin.fontScale = 2;
    const root = await render(
      <SummaryStrip
        cells={[
          { label: 'Outstanding', value: '$1,056.00' },
          { label: 'Overdue', value: '$637.50', tone: 'alert' },
        ]}
      />,
    );
    const cells = root.container.queryAll((n) => n.type === 'View' && n.props.accessible === true);
    expect(cells.map((c) => flat(c.props.style).flexBasis)).toEqual([280, 280]);
  });
});

describe('tab labels (B7)', () => {
  it('cap the text scale by width', () => {
    expect(tabLabelMaxScale(320)).toBe(1.15);
    expect(tabLabelMaxScale(430)).toBe(1.3);
  });

  it('the label caps its scale; the iOS screen-reader label stays as React Navigation made it', async () => {
    mockWin.width = 430;
    let opts: ReturnType<typeof useTabBarOptions> | null = null;
    function Probe() {
      opts = useTabBarOptions();
      return null;
    }
    await render(<Probe />);
    const label = await render(<>{opts!.tabBarLabel({ color: '#000', children: 'Invoices' })}</>);
    const text = label.container.queryAll((n) => n.type === 'Text')[0];
    expect(text.props.maxFontSizeMultiplier).toBe(1.3);
    expect(text.props.numberOfLines).toBe(1);
    expect(tabA11yLabel('Jobs', 1, 5)).toBe(RN.Platform.OS === 'ios' ? 'Jobs, tab, 2 of 5' : undefined);
  });
});

describe('segmented, live total, snackbar (B9, B10)', () => {
  it('segmented stacks by width per option and text size', () => {
    expect(segmentedStacked(390, 1, 2)).toBe(false);
    expect(segmentedStacked(390, 1, 4)).toBe(false); // mockup: Jobs filter on one row
    expect(segmentedStacked(320, 2, 4)).toBe(true); // Android 200 %, LB-02
    expect(segmentedStacked(430, 2.35, 2)).toBe(true); // Pro Max AX-XL, S-05 Cancelled / No-show
    expect(segmentedStacked(430, 1.3, 2)).toBe(false);
    expect(segmentedStacked(411, 1.9999, 2)).toBe(true); // Android reports 2.0 as 1.9999
    expect(segmentedStacked(390, 1.3, 4)).toBe(true); // 4 options at 130 %: 67 dp each
  });

  it('B-09: a too-narrow row slides sideways; only 200 % text stacks', () => {
    expect(segmentedLayout(320, 1, 4)).toBe('scroll'); // Invoices / Reports on a 320 dp phone
    expect(segmentedLayout(390, 1.3, 4)).toBe('scroll');
    expect(segmentedLayout(390, 1, 4)).toBe('row');
    expect(segmentedLayout(320, 1, 3)).toBe('row'); // Jobs filter: 3 options still fit
    expect(segmentedLayout(320, 2, 4)).toBe('stack');
    expect(segmentedLayout(430, 2.35, 2)).toBe('stack');
  });

  it.each([
    [1, 'row'],
    [2.35, 'column'],
  ])('Segmented at %s× text: %s', async (scale, direction) => {
    mockWin.width = 430;
    mockWin.fontScale = scale;
    const root = await render(
      <Segmented<string>
        accessibilityLabel="Outcome"
        options={[
          { value: 'c', label: 'Cancelled' },
          { value: 'n', label: 'No-show' },
        ]}
        value="c"
        onChange={() => {}}
      />,
    );
    const group = root.container.queryAll((n) => n.type === 'View' && n.props.accessibilityRole === 'radiogroup')[0];
    expect(flat(group.props.style).flexDirection).toBe(direction);
  });

  it('LiveTotal: the amount is one line that shrinks to fit, under the text at large text', async () => {
    mockWin.fontScale = 2.35;
    const root = await render(<LiveTotal value="$110.00">Late cancel, 100 %</LiveTotal>);
    const amount = root.container.queryAll((n) => n.type === 'Text' && n.props.children === '$110.00')[0];
    expect(amount.props.numberOfLines).toBe(1);
    expect(amount.props.adjustsFontSizeToFit).toBe(true);
    const box = root.container.queryAll((n) => n.type === 'View' && n.props.accessibilityLiveRegion === 'polite')[0];
    expect(flat(box.props.style).flexDirection).toBe('column');
  });

  it('snackbar at large text: message on its own, capped text, tap closes', async () => {
    mockWin.fontScale = 2.35;
    const onDismiss = jest.fn();
    const msg = 'Added to Lakeside invoice (Nov 16–29)';
    const root = await render(<SnackbarCard message={msg} actions={[{ label: 'Undo', onPress: () => {} }, { label: 'View', onPress: () => {} }]} onDismiss={onDismiss} />);
    const card = root.container.queryAll((n) => n.type === 'View' && n.props.accessibilityLiveRegion === 'polite')[0];
    expect(flat(card.props.style).flexDirection).toBe('column');
    const texts = root.container.queryAll((n) => n.type === 'Text');
    expect(texts.every((x) => x.props.maxFontSizeMultiplier === SNACK_MAX_SCALE)).toBe(true);
    const message = root.container.queryAll((n) => n.type === 'View' && n.props.accessible === false && typeof n.props.onClick === 'function')[0];
    await act(async () => message.props.onClick());
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('list segmented controls at large text (B12)', () => {
  // The option sets of S-11 Invoices, S-16 Reports (range, mode) and S-07 Jobs; none of them passes `stacked`.
  const SETS: Record<string, string[]> = {
    invoices: ['Open', 'Sent', 'Paid', 'All'],
    reportsRange: ['This month', 'Last month', 'This year', 'Custom'],
    reportsMode: ['By job date', 'By payment date'],
    jobs: ['Upcoming', 'Past', 'All'],
  };
  const cases: [string, number, number, string][] = [];
  for (const name of Object.keys(SETS)) {
    cases.push([name, 390, 1, 'row'], [name, 430, 2.35, 'column'], [name, 411, 2, 'column']);
  }

  it.each(cases)('%s at %sdp, %s× text: %s', async (name, width, scale, direction) => {
    mockWin.width = width;
    mockWin.fontScale = scale;
    const root = await render(<Segmented<string> options={SETS[name].map((l) => ({ value: l, label: l }))} value={SETS[name][0]} onChange={() => {}} />);
    const group = root.container.queryAll((n) => n.type === 'View' && n.props.accessibilityRole === 'radiogroup')[0];
    expect(flat(group.props.style).flexDirection).toBe(direction);
  });
});

describe('dialog buttons, nav title, button bar at large text (iOS-01, iOS-02, iOS-04)', () => {
  it('ConfirmDialog buttons ask for more width as the text grows (they wrap under each other at AX-XL)', async () => {
    const basisAt = async (scale: number) => {
      mockWin.width = 430;
      mockWin.fontScale = scale;
      const root = await render(<ConfirmDialog visible title="Add your name and address" confirmLabel="Add details" onCancel={() => {}} onConfirm={() => {}} />);
      const acts = root.container.queryAll((n) => n.type === 'View' && flat(n.props.style).flexWrap === 'wrap' && flat(n.props.style).gap === 8)[0];
      return acts.children.map((c) => flat((c as TestInstance).props.style).flexBasis);
    };
    expect(await basisAt(1)).toEqual([110, 110]);
    expect(await basisAt(2.35)).toEqual([259, 259]);
  });

  it('the nav bar title caps its text scale', async () => {
    mockWin.fontScale = 2.35;
    const root = await render(<NavBar title="Your business" back={false} />);
    const title = root.container.queryAll((n) => n.type === 'Text' && n.props.children === 'Your business')[0];
    expect(title.props.maxFontSizeMultiplier).toBe(NAV_TITLE_MAX_SCALE);
  });

  it('ButtonBar row cells ask for more width at large text', async () => {
    mockWin.fontScale = 2.35;
    const root = await render(
      <ButtonBar row>
        <RN.Text>Email to agency</RN.Text>
        <RN.Text>Share PDF</RN.Text>
      </ButtonBar>,
    );
    const cells = root.container.queryAll((n) => n.type === 'View' && flat(n.props.style).flexBasis === 282);
    expect(cells).toHaveLength(2);
  });
});

describe('sheet header at large text (iOS-05)', () => {
  it('title and subtitle cap their text scale so the sheet body keeps room', async () => {
    mockWin.fontScale = 2.35;
    const root = await render(<SheetHeader title="Set a backup password" subtitle="Every backup file is encrypted with it." onClose={() => {}} />);
    const texts = root.container.queryAll((n) => n.type === 'Text' && (n.props.children === 'Set a backup password' || n.props.children === 'Every backup file is encrypted with it.'));
    expect(texts).toHaveLength(2);
    expect(texts.every((x) => x.props.maxFontSizeMultiplier === SHEET_HEADER_MAX_SCALE)).toBe(true);
  });
});
