/**
 * S-19 sample data and S-24 "Delete all data" — the writes, plus the More rows' values. Pure over the db (tested with
 * makeTestDb); the phone binds files / screens in ./actions.ts.
 */
import { formatPercent, formatShortDate } from '@/domain';

import { listAgencies } from '@/db/repos/agencies';
import { TABLE_NAMES, deleteAllData } from '@/db/repos/data';
import { getSettings, type BusinessInfo } from '@/db/repos/settings';
import { listW2Sources } from '@/db/repos/w2';
import type { AppDb } from '@/db/types';
import type { FileStore } from '@/files/files';
import { loadSampleData, removeSampleData } from '@/sample/load';
import type { ServiceDeps } from '@/services/ports';

/** The word S-24 asks for. */
export const DELETE_WORD = 'DELETE';
export const canDeleteAll = (typed: string) => typed.trim() === DELETE_WORD;

export interface WipeEnv {
  files: Pick<FileStore, 'deleteDir' | 'deleteFile'>;
  tablesChanged: (tables: readonly string[]) => void;
}

/** S-24: every row (settings too → S-01 shows again) and every invoice PDF. Backups the user made are not touched. */
export function deleteEverything(db: AppDb, env: WipeEnv): void {
  deleteAllData(db, env.files);
  // DELETE without WHERE sends no change event (A008 B-120): tell every live screen.
  env.tablesChanged(TABLE_NAMES);
}

/** S-19 "Load sample data" (§8). false when it was already loaded. */
export function loadSample(deps: ServiceDeps, env: Pick<WipeEnv, 'tablesChanged'>): boolean {
  const done = loadSampleData(deps);
  env.tablesChanged(TABLE_NAMES);
  return done;
}

/** S-19 "Remove sample data": one tap, with the sample's PDFs. */
export function removeSample(db: AppDb, env: WipeEnv): void {
  const { pdfPaths } = removeSampleData(db);
  for (const p of pdfPaths) env.files.deleteFile(p);
  env.tablesChanged(TABLE_NAMES);
}

/** "25% · 10%" (only the percents that are set), or null. */
export function setAsideText(s: { taxesPercent: number | null; retirementPercent: number | null }): string | null {
  const parts = [s.taxesPercent, s.retirementPercent].filter((p): p is number => p != null).map(formatPercent);
  return parts.length ? parts.join(' · ') : null;
}

/** "Dec 1" from the stored local ISO time. */
export const backupDayText = (lastBackupAt: string | null) => (lastBackupAt ? formatShortDate(lastBackupAt.slice(0, 10)) : null);

export interface MoreValues {
  /** Active agencies + employers. */
  payers: number;
  setAside: string | null;
  lastBackup: string | null;
  theme: 'system' | 'light' | 'dark';
  sampleLoaded: boolean;
}

export function moreValues(db: AppDb): MoreValues {
  const s = getSettings(db);
  return {
    payers: listAgencies(db).length + listW2Sources(db).length,
    setAside: setAsideText(s.setAside),
    lastBackup: backupDayText(s.lastBackupAt),
    theme: s.theme,
    sampleLoaded: s.sampleLoaded,
  };
}

// ---------------------------------------------------------------------------
// S-20 Your business info
// ---------------------------------------------------------------------------

/**
 * S-20 also has "Invoice footer", which 1C's BusinessInfo lacks. getSettings keeps the stored `business` object as
 * is, so the extra field rides along in the same JSON. TODO(merge P2): add `invoiceFooter` to BusinessInfo (asked).
 */
export type BusinessInfoWithFooter = BusinessInfo & { invoiceFooter: string };
/** S-20 form value. */
export type BusinessForm = BusinessInfoWithFooter;

export const businessFormOf = (b: BusinessInfo): BusinessForm => ({ invoiceFooter: '', ...b }) as BusinessForm;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** 123-45-6789 / 123456789 — a Social Security number, never on an invoice. */
const SSN = /^\d{3}-?\d{2}-?\d{4}$/;

export function validateBusiness(f: BusinessForm, t: (k: string) => string): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.yourName.trim()) e.yourName = t('system:s20.errors.yourName');
  if (f.email.trim() && !EMAIL.test(f.email.trim())) e.email = t('system:s20.errors.email');
  const ein = f.ein.trim();
  if (ein && SSN.test(ein) && !/^\d{2}-\d{7}$/.test(ein)) e.ein = t('system:s20.errors.ssn');
  return e;
}

export function trimBusiness(f: BusinessForm): BusinessForm {
  const out = { ...f };
  for (const k of Object.keys(out) as (keyof BusinessForm)[]) out[k] = out[k].trim();
  return out;
}
