/** Phone bindings of ./data.ts (real database, invoice PDFs, live screens) + the S-19 hook. */
import { db, markTablesChanged, useLive } from '@/db';
import { invoiceFiles } from '@/files';
import { appDeps } from '@/services';

import { deleteEverything, loadSample, moreValues, removeSample, type MoreValues } from './data';

const env = { files: invoiceFiles, tablesChanged: markTablesChanged };

/** Notification resync after S-24 / sample load / sample removal (S3's `afterRestore`, wired in app/_layout.tsx). */
let afterWipe: () => void = () => {};
export function setAfterDataWipe(fn: () => void): void {
  afterWipe = fn;
}

export function deleteAllNow(): void {
  deleteEverything(db, env);
  afterWipe();
}

export const loadSampleNow = () => {
  const r = loadSample(appDeps(), env);
  afterWipe();
  return r;
};

export function removeSampleNow(): void {
  removeSample(db, env);
  afterWipe();
}

export function useMoreValues(): MoreValues {
  'use no memo';
  return useLive(() => moreValues(db), [], ['settings', 'agencies', 'w2_sources']);
}
