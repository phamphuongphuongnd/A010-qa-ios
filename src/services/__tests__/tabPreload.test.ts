import { noteTouch, PRELOAD_FIRST_MS, PRELOAD_GAP_MS, PRELOAD_QUIET_MS, PRELOAD_RETRY_MS, preloadTabs } from '../tabPreload';

let day = 0;

describe('preloadTabs', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(Date.UTC(2026, 11, 4 + ++day))); // each test a day later: an earlier test's touch is long ago
  });
  afterEach(() => jest.useRealTimers());

  it('warms the four tabs one at a time, in order, spaced out', () => {
    const calls: string[] = [];
    preloadTabs((h) => calls.push(h));
    expect(calls).toEqual([]);
    jest.advanceTimersByTime(PRELOAD_FIRST_MS);
    expect(calls).toEqual(['/jobs']);
    jest.advanceTimersByTime(PRELOAD_GAP_MS);
    expect(calls).toEqual(['/jobs', '/invoices']);
    jest.advanceTimersByTime(PRELOAD_GAP_MS * 2);
    expect(calls).toEqual(['/jobs', '/invoices', '/reports', '/more']);
  });

  it('waits while the user is touching the screen', () => {
    const calls: string[] = [];
    preloadTabs((h) => calls.push(h));
    jest.advanceTimersByTime(PRELOAD_FIRST_MS - 100);
    noteTouch();
    jest.advanceTimersByTime(100); // the timer is due, but a touch was just made
    expect(calls).toEqual([]);
    jest.advanceTimersByTime(PRELOAD_QUIET_MS + PRELOAD_RETRY_MS);
    expect(calls).toEqual(['/jobs']);
  });

  it('a failing prefetch does not stop the others; cancel stops the rest', () => {
    const calls: string[] = [];
    const cancel = preloadTabs((h) => {
      calls.push(h);
      if (h === '/jobs') throw new Error('not mounted');
    });
    jest.advanceTimersByTime(PRELOAD_FIRST_MS + PRELOAD_GAP_MS);
    expect(calls).toEqual(['/jobs', '/invoices']);
    cancel();
    jest.advanceTimersByTime(20_000);
    expect(calls).toEqual(['/jobs', '/invoices']);
  });
});
