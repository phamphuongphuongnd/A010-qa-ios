/**
 * iOS QA B8 (Pro Max, Accessibility XL): S-24 "Delete all data" sat under the keyboard while typing DELETE (button
 * top 620, keyboard top 611). useRevealFocused(ref, toEnd) scrolls on past the field while the field stays in view.
 */
import { act, createRef, type ComponentRef } from 'react';
import { Keyboard, Platform, TextInput, type ScrollView } from 'react-native';
import { createRoot } from 'test-renderer';

import { useRevealFocused } from '../keyboard';

type Box = { y: number; height: number };
const measurable = (b: Box) => ({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, b.y, 430, b.height) });

/** Pro Max AX-XL S-24: scroll view 155..611 (KeyboardAvoidingView), content 760, field 420..560, offset 0. */
function setup() {
  const inner = measurable({ y: 155, height: 760 });
  const field = { ...measurable({ y: 420, height: 140 }), measureLayout: (_to: unknown, ok: () => void) => ok() };
  const scrollTo = jest.fn();
  const sv = { ...measurable({ y: 155, height: 456 }), getInnerViewRef: () => inner, scrollTo };
  jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(field as never);
  let fire: (e: unknown) => void = () => {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((_n: string, cb: (e: unknown) => void) => {
    fire = cb;
    return { remove: jest.fn() };
  }) as never);
  jest.spyOn(global, 'requestAnimationFrame').mockImplementation((cb) => {
    cb(0);
    return 0;
  });
  return { sv, scrollTo, show: () => fire({ endCoordinates: { screenX: 0, screenY: 611, width: 430, height: 321 } }) };
}

async function run(toEnd: boolean) {
  const { sv, scrollTo, show } = setup();
  const ref = createRef<ComponentRef<typeof ScrollView>>();
  (ref as { current: unknown }).current = sv;
  function Probe() {
    useRevealFocused(ref, toEnd);
    return null;
  }
  await act(async () => {
    createRoot().render(<Probe />);
  });
  await act(async () => {
    show();
    await new Promise((r) => setTimeout(r, 0));
  });
  return scrollTo;
}

afterEach(() => jest.restoreAllMocks());

const ios = Platform.OS === 'ios' ? describe : describe.skip;
ios('useRevealFocused (B8)', () => {
  it('field above the keyboard: plain reveal leaves the screen alone', async () => {
    expect(await run(false)).not.toHaveBeenCalled();
  });

  it('revealToEnd scrolls on so what is under the field (the button) comes up, the field still in view', async () => {
    // field top 420 may go up to 155 + 16 → 249; the end of the content is 760 - 456 = 304 away → 249.
    expect(await run(true)).toHaveBeenCalledWith({ y: 249, animated: true });
  });
});
