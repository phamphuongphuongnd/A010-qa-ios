import type { ComponentType } from 'react';

import NotFound from '../+not-found';

/**
 * UI kit gallery (1D) — dev builds only. LB-05 + perf4: a release build shows "not found" here, and the gallery module
 * (the whole kit in every state, ~660 lines) is not even in its bundle: `__DEV__` is false at build time, so Metro
 * drops this require.
 */
const Gallery: ComponentType | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- dev-only module, dropped from release bundles
    (require('@/dev/Gallery') as typeof import('@/dev/Gallery')).Gallery
  : null;

export default function GalleryRoute() {
  return Gallery ? <Gallery /> : <NotFound />;
}
