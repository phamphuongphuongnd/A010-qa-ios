/**
 * S-22 Backup & restore (F-18): one encrypted file of all data + invoice PDFs, and restoring one.
 * Native parts (files, picker, share sheet, folder) come in through `AppFileIO` / native.ts so Jest runs all of it.
 * Never logs data or file contents. Pattern: A008 src/backup (ran on a Galaxy A13 + iPhone).
 */
import { TABLE_NAMES, countDataJson, dumpAll, dumpJson, dumpTable, replaceAllDataJson, type DataDump } from '@/db/repos/data';
import { getSettings, updateSettings } from '@/db/repos/settings';
import type { AppDb } from '@/db/types';
import { FILE_ROOTS } from '@/files/paths';

import { DEVICE_KEYS, DEVICE_LOCAL_SETTINGS, DEVICE_PREFIX, deviceRows, getDeviceValue, isDeviceRow, setDeviceValue } from './deviceStore';
import { BackupError, keyForFile, keyFromJson, keyToJson, newBackupKey, openAsync, sealAsync, type BackupKey, type Rng } from './format';
import { packBackup, unpackBackup, type BackupCounts, type Manifest } from './pack';

/** The app's own files (relative to the document directory). */
export interface AppFileIO {
  /** Every file under `root` (recursive), as relative paths "invoices/LKS-101.pdf". Missing root → []. */
  listFiles(root: string): Promise<string[]>;
  readBytes(path: string): Promise<Uint8Array>;
  writeBytes(path: string, bytes: Uint8Array): Promise<void>;
  /** Missing is fine. */
  deleteDir(path: string): Promise<void>;
  /** Moves a folder into place (replacing `to`); missing `from` is fine. */
  moveDir(from: string, to: string): Promise<void>;
}

export interface BackupDeps {
  db: AppDb;
  io: AppFileIO;
  rng: Rng;
  now?: () => Date;
  appVersion?: string | null;
  /**
   * Tell open screens which tables changed (the phone passes @/db `markTablesChanged`). Restore empties tables with
   * DELETE without WHERE — SQLite's truncate shortcut sends no change event (A008 B-120).
   */
  tablesChanged?: (tables: readonly string[]) => void;
  /**
   * Hold screen refreshes while a restore runs (the phone passes @/db `suspendLiveUpdates`): its statements run off the
   * JS thread, and a screen re-querying meanwhile would wait for them — and read a half-restored database.
   */
  suspendLive?: () => () => void;
}

export type BackupStep = 'deriving' | 'packing' | 'encrypting' | 'reading' | 'checking' | 'restoring';
export type OnStep = (step: BackupStep) => void;

/** Restore writes here first, so a failure never leaves half the old files and half the new. */
export const RESTORE_STAGING = 'restore-staging';
export const BACKUP_EXTENSION = 'terpbook';
export const BACKUP_MIME = 'application/octet-stream';
export const BACKUP_NAME_PATTERN = /^Terpbook-backup-\d{4}-\d{2}-\d{2}-\d{4}\.terpbook$/;

const pad = (n: number) => String(n).padStart(2, '0');

/** "Terpbook-backup-2026-12-01-0930.terpbook" (phone's local time; sorts by time; never a person's name). */
export function backupFileName(at: Date): string {
  return `Terpbook-backup-${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}.${BACKUP_EXTENSION}`;
}

/** Local ISO time with offset (the date shown on S-22 is the phone's day, not UTC's — A008 B-52). */
export function localIso(d: Date): string {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const abs = Math.abs(off);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(
    d.getSeconds(),
  )}.${String(d.getMilliseconds()).padStart(3, '0')}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

// ---------------------------------------------------------------------------
// Backup password (set once, typed twice; the derived key stays on the phone)
// ---------------------------------------------------------------------------

export function storedBackupKey(db: AppDb): BackupKey | null {
  return keyFromJson(getDeviceValue(db, DEVICE_KEYS.backupKey));
}

export const hasBackupPassword = (db: AppDb) => storedBackupKey(db) != null;

/** Derives (slow, async) and stores the key. Older backup files still need the password they were made with. */
export async function setBackupPassword(db: AppDb, password: string, rng: Rng, iterations?: number): Promise<void> {
  const k = await newBackupKey(password, rng, iterations);
  setDeviceValue(db, DEVICE_KEYS.backupKey, keyToJson(k));
}

// ---------------------------------------------------------------------------
// Make a backup
// ---------------------------------------------------------------------------

export interface MadeBackup {
  bytes: Uint8Array;
  fileName: string;
  createdAt: string;
  counts: BackupCounts & { files: number };
}

/** The data part of a backup: every row except this phone's own settings (JS reference of `backupDumpJson`). */
export function backupDump(db: AppDb): DataDump {
  const dump = dumpAll(db);
  return { ...dump, settings: dump.settings.filter((r) => !isDeviceRow(r.key)) };
}

/** data.json of a backup (= JSON.stringify(backupDump(db))), built by SQLite off the JS thread, + row counts. */
const BACKUP_DUMP = { skipSettings: { prefix: DEVICE_PREFIX, keys: DEVICE_LOCAL_SETTINGS } };

export function backupDumpJson(db: AppDb) {
  return dumpJson(db, BACKUP_DUMP);
}

async function readAppFiles(io: AppFileIO): Promise<Record<string, Uint8Array>> {
  const out: Record<string, Uint8Array> = {};
  for (const root of FILE_ROOTS) {
    for (const path of await io.listFiles(root)) out[path] = await io.readBytes(path);
  }
  return out;
}

/** Builds the encrypted file in memory. Throws BackupError('no_password') before the password is set. */
export async function buildBackup(deps: BackupDeps, onStep?: OnStep): Promise<MadeBackup> {
  const key = storedBackupKey(deps.db);
  if (!key) throw new BackupError('no_password');
  const at = deps.now?.() ?? new Date();
  onStep?.('packing');
  const { json, counts: rows } = await dumpJson(deps.db, BACKUP_DUMP, 'bytes');
  const counts = { agencies: rows.agencies, jobs: rows.jobs, invoices: rows.invoices };
  const files = await readAppFiles(deps.io);
  const zip = await packBackup({ dataJson: json, counts, files, createdAt: localIso(at), appVersion: deps.appVersion });
  onStep?.('encrypting');
  const bytes = await sealAsync(zip, key, deps.rng);
  return { bytes, fileName: backupFileName(at), createdAt: localIso(at), counts: { ...counts, files: Object.keys(files).length } };
}

/** After the file was saved: S-22 "Last backup: Dec 1, 2026 · 0.4 MB", the 30-day reminder restarts. */
export function recordBackup(db: AppDb, made: Pick<MadeBackup, 'createdAt' | 'bytes'>): void {
  updateSettings(db, { lastBackupAt: made.createdAt, lastBackupBytes: made.bytes.length });
  setDeviceValue(db, DEVICE_KEYS.autoBackupFailedAt, null);
}

// ---------------------------------------------------------------------------
// Restore
// ---------------------------------------------------------------------------

export interface OpenedBackup {
  manifest: Manifest;
  /** data.json as UTF-8 bytes — never a JS string (SQLite checks, counts and restores it). */
  data: Uint8Array;
  files: Record<string, Uint8Array>;
  key: BackupKey;
  /** For the confirm text: "Backup from Dec 1, 2026 · 3 agencies · 25 jobs". */
  counts: BackupCounts;
  createdAt: string;
  /** Size of the file (becomes "Last backup … 0.4 MB" when the file is newer than the phone's last backup). */
  bytes: number;
}

/**
 * Decrypts and checks the whole file — nothing on the phone changes yet (`db` only runs SQLite's JSON check and
 * counts). BackupError codes: not_backup · newer_version · wrong_password · corrupt.
 */
export async function openBackup(db: AppDb, file: Uint8Array, password: string, onStep?: OnStep): Promise<OpenedBackup> {
  onStep?.('deriving');
  const key = await keyForFile(file, password);
  onStep?.('checking');
  const zip = await openAsync(file, key);
  const { manifest, dataJson, files } = await unpackBackup(zip);
  const counts = await countDataJson(db, dataJson);
  if (!counts) throw new BackupError('corrupt', 'dump');
  return { manifest, data: dataJson, files, key, counts, createdAt: manifest.createdAt, bytes: file.length };
}

/**
 * "Replace": files to a staging folder, then all rows in one transaction (1C `replaceAllData`), then the staged
 * folders swap in. This phone's own settings (folder, onboarding, device.*) are kept; the password that opened the
 * file becomes this phone's backup password; "Last backup" becomes the file's date when that is newer
 * (fact expo-device-bugs-checklist).
 */
export async function restoreBackup(deps: BackupDeps, opened: OpenedBackup, onStep?: OnStep): Promise<void> {
  const { db, io } = deps;
  onStep?.('restoring');
  await io.deleteDir(RESTORE_STAGING);
  try {
    for (const [path, bytes] of Object.entries(opened.files)) await io.writeBytes(`${RESTORE_STAGING}/${path}`, bytes);
  } catch (e) {
    await io.deleteDir(RESTORE_STAGING);
    throw e;
  }

  const current = dumpTable(db, 'settings').filter((r) => isDeviceRow(r.key));
  const keep = new Map(current.map((r) => [r.key, r.value]));
  for (const r of deviceRows(db)) keep.set(r.key, r.value);
  keep.set(DEVICE_KEYS.backupKey, keyToJson(opened.key));
  const settingsOf = (fromFile: { key: string; value: string }[]) => [
    ...fromFile.filter((r) => typeof r.key === 'string' && !isDeviceRow(r.key)),
    ...[...keep].map(([key, value]) => ({ key, value })),
  ];

  const resume = deps.suspendLive?.();
  try {
    await replaceAllDataJson(db, opened.data, settingsOf);
  } catch (e) {
    resume?.();
    await io.deleteDir(RESTORE_STAGING);
    throw e;
  }
  const last = getSettings(db).lastBackupAt;
  if (!last || new Date(last).getTime() < new Date(opened.createdAt).getTime()) {
    updateSettings(db, { lastBackupAt: opened.createdAt, lastBackupBytes: opened.bytes });
  }
  try {
    for (const root of FILE_ROOTS) {
      await io.deleteDir(root);
      await io.moveDir(`${RESTORE_STAGING}/${root}`, root);
    }
    await io.deleteDir(RESTORE_STAGING);
  } finally {
    // Every table was replaced: announce all of them (after the files are in place, even if a move failed).
    resume?.();
    deps.tablesChanged?.(TABLE_NAMES);
  }
}

/** Last backup line for S-22, or null ("No backup yet"). */
export function lastBackupInfo(db: AppDb): { at: string; bytes: number | null } | null {
  const s = getSettings(db);
  return s.lastBackupAt ? { at: s.lastBackupAt, bytes: s.lastBackupBytes } : null;
}

/** "12.4 MB" · "0.4 MB" · "85 KB" (decimal units, like the phone's Files app). */
export function formatBytes(n: number): string {
  if (n < 1000) return `${n} B`;
  if (n < 100_000) return `${Math.round(n / 1000)} KB`;
  if (n < 1_000_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  return `${(n / 1_000_000_000).toFixed(1)} GB`;
}
