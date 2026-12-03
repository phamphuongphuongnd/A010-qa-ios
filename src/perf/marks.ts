/**
 * Cold-start marks for the A13 (qa/perf): where the ~2.75 s of busy JS thread between launch and a settled Today goes.
 * Off unless the bundle is built with EXPO_PUBLIC_PERF_MARKS=1 (inlined at build time — the calls are no-ops otherwise).
 * One logcat line (`ReactNativeJS`): "[perf] start … name=+ms …" — `start` is Date.now() of the first JS mark, so it
 * lines up with the device clock of the launch; every mark is ms after it. Gradle does not see the variable: delete
 * android/app/build/generated/assets + a change to this file forces the bundle (and this transform) to be rebuilt.
 */
const ON = process.env.EXPO_PUBLIC_PERF_MARKS === '1';

const marks: [string, number][] = [];
let dumped = false;

export function perfMark(name: string): void {
  if (!ON) return;
  marks.push([name, Date.now()]);
}

/** Logs the marks once (Today's full render, or 8 s after the first mark). */
export function perfDump(): void {
  if (!ON || dumped || !marks.length) return;
  dumped = true;
  const start = marks[0]![1];
  console.log(`[perf] start ${start} ${marks.map(([n, t]) => `${n}=+${t - start}`).join(' ')}`);
}

if (ON) setTimeout(perfDump, 8000);
