/**
 * Jest helpers to render a whole S3 screen with `test-renderer` (pattern of src/ui/__tests__/render.test.tsx).
 * The test file mocks '@/db/client' (→ a better-sqlite3 sample database), expo-router, the clock and native modules.
 */
import { act, type ReactElement } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer';

import { ThemeProvider } from '@/theme';

export async function renderScreen(el: ReactElement): Promise<Root> {
  const root = createRoot();
  await act(async () => {
    root.render(<ThemeProvider preference="light">{el}</ThemeProvider>);
  });
  return root;
}

/** Every string in the tree, in order. */
export function texts(node: TestInstance): string[] {
  const out: string[] = [];
  const walk = (n: TestInstance | string) => {
    if (typeof n === 'string') out.push(n);
    else n.children.forEach(walk);
  };
  walk(node);
  return out;
}

/**
 * Presses the innermost pressable (host view with Pressability's `onClick`) whose text contains `label` — the same path
 * as an accessibility click (`currentTarget === target`).
 */
export async function press(root: Root, label: string): Promise<void> {
  const hit = root.container.queryAll((n) => typeof n.props.onClick === 'function' && texts(n).some((s) => s.includes(label)));
  const target = hit.at(-1);
  if (!target) throw new Error(`No pressable "${label}"`);
  await act(async () => {
    target.props.onClick({ nativeEvent: {}, currentTarget: 1, target: 1, stopPropagation: () => {} });
  });
}
