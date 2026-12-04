/**
 * S-22 "Automatic backup: Weekly" into the folder the user picked (Android SAF → Google Drive; iOS Files → iCloud
 * Drive), run by the background task (backgroundTask.ts) or when the app opens / comes back. Keeps the newest 3 files.
 * Also the "> 30 days since the last backup" reminder (S-22 callout; S-21 / §6 notification "Time to back up").
 */
import { and, asc, eq } from 'drizzle-orm';

import { getSettings, type AppSettings } from '@/db/repos/settings';
import { agencies } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';

import { DEVICE_KEYS, autoBackupMode, getDeviceValue, setDeviceValue, type AutoBackupMode } from './deviceStore';
import { BackupError } from './format';
import { usableLastBackup } from './lastBackup';
import { BACKUP_NAME_PATTERN, buildBackup, hasBackupPassword, recordBackup, type BackupDeps } from './service';

const DAY_MS = 24 * 60 * 60 * 1000;
export const AUTO_INTERVAL_DAYS = 7;
export const AUTO_KEEP = 3;
/** product.md S-22 / §6: remind when the last backup is more than 30 days old. */
export const REMIND_AFTER_DAYS = 30;

/** The picked folder, as the background task sees it. */
export interface FolderPort {
  /** File names in the folder (real display names — not Drive document ids, fact expo-native-v2-gotchas B-45). */
  list(): Promise<string[]>;
  write(name: string, bytes: Uint8Array): Promise<void>;
  remove(name: string): Promise<void>;
}

/** Weekly backup is due: on, a folder picked, and 7 days (less 1 h of scheduling slack) since the last one. */
export function autoBackupDue(mode: AutoBackupMode, s: Pick<AppSettings, 'backupFolderUri' | 'lastBackupAt'>, now: Date): boolean {
  if (mode !== 'weekly' || !s.backupFolderUri) return false;
  const last = usableLastBackup(s.lastBackupAt, now); // a future time (clock set forward then back) counts as never (B-02)
  if (!last) return true;
  return now.getTime() - new Date(last).getTime() >= AUTO_INTERVAL_DAYS * DAY_MS - 60 * 60 * 1000;
}

/** Our backup files beyond the newest `keep` (other files in the folder are never touched). */
export function filesToPrune(names: readonly string[], keep: number = AUTO_KEEP): string[] {
  return names
    .filter((n) => BACKUP_NAME_PATTERN.test(n))
    .sort()
    .reverse()
    .slice(keep);
}

export type AutoResult = 'off' | 'not_due' | 'no_password' | 'done' | 'failed';

/**
 * One automatic backup if due. A failure (folder gone / permission lost / full) is remembered for S-22 and never
 * throws — the background task must finish.
 */
export async function runAutoBackup(
  deps: BackupDeps,
  folder: (uri: string) => FolderPort,
  opts: { force?: boolean } = {},
): Promise<AutoResult> {
  const now = deps.now?.() ?? new Date();
  const s = getSettings(deps.db);
  const mode = autoBackupMode(deps.db);
  if (mode !== 'weekly' || !s.backupFolderUri) return 'off';
  if (!opts.force && !autoBackupDue(mode, s, now)) return 'not_due';
  if (!hasBackupPassword(deps.db)) return 'no_password';
  try {
    const port = folder(s.backupFolderUri);
    const made = await buildBackup({ ...deps, now: () => now });
    await port.write(made.fileName, made.bytes);
    recordBackup(deps.db, made);
    try {
      for (const old of filesToPrune(await port.list())) await port.remove(old);
    } catch {
      // Pruning is best effort; the new file is saved.
    }
    return 'done';
  } catch {
    setDeviceValue(deps.db, DEVICE_KEYS.autoBackupFailedAt, now.toISOString());
    return 'failed';
  }
}

/** S-22 shows "Automatic backup couldn't reach the folder. Choose it again." */
export function autoBackupFailedAt(db: AppDb): string | null {
  return getDeviceValue(db, DEVICE_KEYS.autoBackupFailedAt);
}

// ---------------------------------------------------------------------------
// 30-day reminder
// ---------------------------------------------------------------------------

export interface BackupReminder {
  /** Over 30 days since the last backup (or since the first real agency, when never backed up). */
  due: boolean;
  /** Days since the last backup; null = never backed up. */
  days: number | null;
}

/** When the user's own data began: the first non-sample agency (nothing to lose before that). */
export function firstDataAt(db: AppDb): string | null {
  const row = db
    .select({ at: agencies.createdAt })
    .from(agencies)
    .where(and(eq(agencies.isSample, false)))
    .orderBy(asc(agencies.createdAt))
    .get();
  return row?.at ?? null;
}

/** Pure: the reminder state for S-22 and the §6 "Time to back up — last backup 31 days ago." notification (S3). */
export function backupReminder(lastBackupAt: string | null, dataSince: string | null, now: Date): BackupReminder {
  const last = usableLastBackup(lastBackupAt, now);
  const since = last ?? dataSince;
  if (!since) return { due: false, days: null };
  const days = Math.floor((now.getTime() - new Date(since).getTime()) / DAY_MS);
  return { due: days > REMIND_AFTER_DAYS, days: last ? days : null };
}

/** The reminder for this database (S3 schedules the notification from it). */
export function backupReminderFor(db: AppDb, now: Date = new Date()): BackupReminder {
  return backupReminder(getSettings(db).lastBackupAt, firstDataAt(db), now);
}

/** Message for a failed backup / restore (screens show it as is). */
export function backupErrorText(e: unknown): string {
  if (!(e instanceof BackupError)) return t('system:s22.errors.failed');
  switch (e.code) {
    case 'wrong_password':
      return t('system:s22.errors.wrongPassword');
    case 'not_backup':
      return t('system:s22.errors.notBackup');
    case 'corrupt':
      return t('system:s22.errors.corrupt');
    case 'newer_version':
      return t('system:s22.errors.newer');
    case 'no_space':
      return t('system:s22.errors.noSpace');
    case 'folder_gone':
      return t('system:s22.errors.folderGone');
    default:
      return t('system:s22.errors.failed');
  }
}
