/**
 * iOS QA B2 (run 46853981812, iPad S-14): SheetFrame's scroll view sits in its own unflattened, clipping box — the iOS
 * sheet reset the scroll view's origin to the top of the sheet and the fields were drawn over the title.
 */
import { act } from 'react';
import * as RN from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { ThemeProvider } from '@/theme';

import { SheetFrame, TextButton } from '..';

jest.mock('expo-router', () => ({
  usePreventRemove: jest.fn(),
  useFocusEffect: jest.fn(),
  router: { back: jest.fn(), push: jest.fn() },
  useRouter: () => ({ back: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));

const flat = (style: unknown) => RN.StyleSheet.flatten(style as RN.StyleProp<RN.ViewStyle>) ?? {};

describe('SheetFrame scroll box (B2)', () => {
  it('the ScrollView is the only child of an unflattened, clipping View', async () => {
    const root = createRoot();
    await act(async () => {
      root.render(
        <ThemeProvider preference="light">
          <SheetFrame title="Record payment" subtitle="Invoice #12 · $120.00 outstanding" footer={<TextButton label="Save" />}>
            <RN.Text>Amount</RN.Text>
          </SheetFrame>
        </ThemeProvider>,
      );
    });
    const box = root.container.queryAll((n) => n.type === 'View' && n.props.collapsable === false && flat(n.props.style).overflow === 'hidden');
    expect(box).toHaveLength(1);
    expect(box[0].children).toHaveLength(1);
    expect((box[0].children[0] as TestInstance).type).toBe('RCTScrollView');
  });
});
