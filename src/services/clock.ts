/**
 * "Now" for screens that show time-based state (Today "Needs closing", overdue invoices). Ticks every
 * `everyMs` and — because JS timers sleep while the app is in the background — also the moment the app comes back to
 * the foreground, so a job that ended meanwhile shows as "Needs closing" at once instead of after a restart (B-59).
 * perf2: only while its screen is focused — a hidden tab re-rendering every minute cost 200–400 ms on the A13; it
 * catches up the moment the screen is focused again.
 */
// Optional navigation (undefined outside a screen), as in @/db useLive (pattern from A006).
import { NavigationContext } from 'expo-router/build/react-navigation/core/NavigationContext.js';
import { useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { perfMark } from '@/perf/marks';

const sameMinute = (a: Date, b: Date) => Math.floor(a.getTime() / 60_000) === Math.floor(b.getTime() / 60_000);

export function useClock(everyMs = 60_000): Date {
  'use no memo';
  const navigation = useContext(NavigationContext);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    const tick = () => {
      const d = new Date();
      // Same minute → same state object: no re-render (screens show minutes).
      setNow((prev) => (everyMs >= 60_000 && sameMinute(prev, d) ? prev : (perfMark('clock'), d)));
    };
    const start = () => {
      if (id == null) id = setInterval(tick, everyMs);
    };
    const stop = () => {
      if (id != null) clearInterval(id);
      id = null;
    };
    const focused = () => !navigation || navigation.isFocused();
    // The first 'focus' comes right after mount, when `now` is fresh: ticking then re-rendered Today in the middle of
    // the cold start (A13). Only a focus after a blur catches up.
    let blurred = !focused();
    if (!blurred) start();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && focused()) tick();
    });
    const offFocus = navigation?.addListener('focus', () => {
      if (blurred) tick();
      blurred = false;
      start();
    });
    const offBlur = navigation?.addListener('blur', () => {
      blurred = true;
      stop();
    });
    return () => {
      stop();
      sub.remove();
      offFocus?.();
      offBlur?.();
    };
  }, [everyMs, navigation]);
  return now;
}
