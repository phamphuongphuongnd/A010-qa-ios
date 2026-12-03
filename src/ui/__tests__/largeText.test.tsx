/**
 * iOS QA B6 / B7 (Pro Max, Accessibility XL; Android 200 % LB-02).
 * B6: an amount row stacks from 150 % so its note gets the whole width ("$120.00 outstanding" broke mid-word);
 *     SummaryStrip cells ask for more width at large text, so they stack instead of breaking "Outstanding".
 * B7: tab labels grow with the system text only up to 130 % (115 % under 360 wide), with the iOS screen-reader label.
 */
import { act } from 'react';
import * as RN from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { ThemeProvider } from '@/theme';

import { amountRowStacked, InvoiceRow, SummaryStrip, tabA11yLabel, tabLabelMaxScale, useTabBarOptions } from '..';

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
