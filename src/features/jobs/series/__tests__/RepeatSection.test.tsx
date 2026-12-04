/** The "Repeat" section renders collapsed, opened, with a summary, a warning at the cap and an error. */
import { act, type ReactElement } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

import { ThemeProvider } from '@/theme';

import { RepeatSection } from '../RepeatSection';
import { DEFAULT_REPEAT, type RepeatState } from '../series';

jest.mock('expo-router', () => ({ usePreventRemove: jest.fn(), useFocusEffect: jest.fn(), router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));

function texts(node: TestInstance): string {
  const out: string[] = [];
  const walk = (n: TestInstance | string) => (typeof n === 'string' ? out.push(n) : n.children.forEach(walk));
  walk(node);
  return out.join('|');
}

async function show(value: RepeatState | null, onChange = jest.fn(), date = '2026-12-07') {
  const root = createRoot();
  const el: ReactElement = <RepeatSection date={date} holidays={new Set(['2026-12-25'])} value={value} onChange={onChange} />;
  await act(async () => root.render(<ThemeProvider preference="light">{el}</ThemeProvider>));
  return { root, all: texts(root.container) };
}

it('is collapsed: "Does not repeat", and switching it on gives the defaults', async () => {
  const onChange = jest.fn();
  const { root, all } = await show(null, onChange);
  expect(all).toContain('Does not repeat');
  expect(all).not.toContain('Skip holidays');
  const sw = root.container.queryAll((n: TestInstance) => n.props.accessibilityRole === 'switch')[0]!;
  await act(async () => (sw.props.onPress ?? sw.props.onClick)());
  expect(onChange).toHaveBeenCalledWith(DEFAULT_REPEAT);
});

it('opened: chips, summary with the first and last day, holidays skipped', async () => {
  const { all } = await show({ ...DEFAULT_REPEAT, weekdays: [1, 5], until: '2026-12-28' });
  for (const s of ['Mon', 'Fri', 'Every week', 'Every 2 weeks', 'On a date', 'After N jobs', 'Skip holidays']) expect(all).toContain(s);
  expect(all).toContain('6 jobs from Dec 7 to Dec 28'); // Mon 7, Fri 11, Mon 14, Fri 18, Mon 21, [Fri 25 skipped], Mon 28
  expect(all).toContain('First Mon, Dec 7 · last Mon, Dec 28');
  expect(all).toContain('1 holiday skipped');
});

it('count mode shows the stepper; a series of 70 is cut at 60 with a warning', async () => {
  const { all } = await show({ ...DEFAULT_REPEAT, endKind: 'count', count: 60, weekdays: [0, 1, 2, 3, 4, 5, 6], skipHolidays: false });
  expect(all).toContain('60 jobs');
  expect(all).not.toContain('at most');
  const until = await show({ ...DEFAULT_REPEAT, weekdays: [0, 1, 2, 3, 4, 5, 6], until: '2027-06-30' });
  expect(until.all).toContain('A series holds at most 60 jobs, so it stops at Feb 5.');
});

it('an invalid rule shows its error instead of a summary', async () => {
  const { all } = await show({ ...DEFAULT_REPEAT, weekdays: [] });
  expect(all).toContain('Choose at least one weekday');
  expect(all).not.toContain('jobs from');
});
