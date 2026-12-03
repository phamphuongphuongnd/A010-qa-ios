/** LB-05: /dev/gallery is the UI kit in dev builds and "not found" in a release build (perf4: not in its bundle). */
import { act } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, Link: ({ children }: { children: unknown }) => children }));
jest.mock('@/dev/Gallery', () => ({ Gallery: () => 'THE GALLERY' }));

const g = globalThis as { __DEV__?: boolean };
const dev = g.__DEV__;
afterEach(() => {
  g.__DEV__ = dev;
});

function texts(n: TestInstance | string): string {
  return typeof n === 'string' ? n : n.children.map(texts).join('|');
}

async function renderRoute(isDev: boolean): Promise<string> {
  g.__DEV__ = isDev;
  let Route: () => unknown = () => null;
  jest.isolateModules(() => {
    Route = jest.requireActual('../../../app/dev/gallery').default;
  });
  const root = createRoot();
  const El = Route as () => null;
  await act(async () => root.render(<El />));
  return texts(root.container);
}

it('dev build: the gallery', async () => {
  expect(await renderRoute(true)).toContain('THE GALLERY');
});

it('release build: not found, no gallery', async () => {
  const s = await renderRoute(false);
  expect(s).not.toContain('THE GALLERY');
  expect(s).toContain('Go to Today');
});
