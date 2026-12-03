/**
 * iOS QA B1 (run 46853981812): NavBar sides get only a minimum width, so the right action ("Save") is laid out at its
 * own width and the measured width then widens both sides — a fixed 48 made "Save" wrap into "Sa / ve" on iPhone SE.
 */
import { act } from 'react';
import * as RN from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { ThemeProvider } from '@/theme';

import { NavBar, TextButton } from '..';
import { TOUCH_MIN } from '../touch';

jest.mock('expo-router', () => ({
  usePreventRemove: jest.fn(),
  useFocusEffect: jest.fn(),
  router: { back: jest.fn(), push: jest.fn() },
  useRouter: () => ({ back: jest.fn() }),
}));
const flat = (style: unknown) => RN.StyleSheet.flatten(style as RN.StyleProp<RN.ViewStyle>) ?? {};
const side = (root: { container: TestInstance }, id: string) => root.container.queryAll((n) => n.type === 'View' && n.props.testID === id)[0];

async function renderBar(right?: boolean) {
  const root = createRoot();
  await act(async () => {
    root.render(
      <ThemeProvider preference="light">
        <NavBar title="Lakeside Interpreting LLC — Sign Language Services" right={right ? <TextButton label="Save" onPress={() => {}} /> : undefined} />
      </ThemeProvider>,
    );
  });
  return root;
}

describe('NavBar sides (B1)', () => {
  it('never clamps the right action to a fixed width', async () => {
    const root = await renderBar(true);
    for (const id of ['navbar-left', 'navbar-right']) {
      const s = flat(side(root, id).props.style);
      expect(s.width).toBeUndefined();
      expect(s.minWidth).toBe(TOUCH_MIN);
      expect(s.flexShrink).toBe(0);
    }
  });

  it('both sides grow to the measured right action, so the title stays centred', async () => {
    const root = await renderBar(true);
    const content = side(root, 'navbar-right').children[0] as TestInstance;
    await act(async () => {
      content.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 59.4, height: 48 } } });
    });
    expect(flat(side(root, 'navbar-left').props.style).minWidth).toBe(60);
    expect(flat(side(root, 'navbar-right').props.style).minWidth).toBe(60);
  });

  it('no right action: back-button width on both sides', async () => {
    const root = await renderBar(false);
    expect(flat(side(root, 'navbar-right').props.style).minWidth).toBe(TOUCH_MIN);
  });
});
