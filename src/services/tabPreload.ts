/**
 * Tab switching: the first visit to Jobs / Invoices / Reports / More mounts the whole screen (queries + first render),
 * ~0.6–0.8 s of JS thread and ~1.2 s CPU on a Galaxy A13 with a big data set — felt as a 1–2 s wait after the tap.
 * Once Today has settled, the other tabs are mounted off-screen one at a time (React Navigation "preload"). Each step
 * only runs when the user has not touched the screen for a moment, so scrolling Today is never competing with it; a
 * tab tapped before its turn simply opens the old way.
 */
export const PRELOAD_ORDER = ['/jobs', '/invoices', '/reports', '/more'] as const;
export const PRELOAD_FIRST_MS = 1500;
export const PRELOAD_GAP_MS = 1500;
/** No touch for this long = idle enough to mount a tab. */
export const PRELOAD_QUIET_MS = 1200;
/** Re-check interval while the user is busy. */
export const PRELOAD_RETRY_MS = 500;

let lastTouchAt = 0;

/** Called on every touch start (root view, capture phase). */
export function noteTouch(): void {
  lastTouchAt = Date.now();
}

/** Calls `prefetch(href)` for each tab in turn, when idle. Returns a cancel function. A failing prefetch never stops the rest. */
export function preloadTabs(prefetch: (href: string) => void, hrefs: readonly string[] = PRELOAD_ORDER): () => void {
  let i = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = (ms: number) => {
    timer = setTimeout(() => {
      if (Date.now() - lastTouchAt < PRELOAD_QUIET_MS) return schedule(PRELOAD_RETRY_MS);
      try {
        prefetch(hrefs[i]!);
      } catch {
        // The tab navigator is not mounted (or the route is gone): nothing to warm up.
      }
      if (++i < hrefs.length) schedule(PRELOAD_GAP_MS);
    }, ms);
  };
  if (hrefs.length) schedule(PRELOAD_FIRST_MS);
  return () => clearTimeout(timer);
}
