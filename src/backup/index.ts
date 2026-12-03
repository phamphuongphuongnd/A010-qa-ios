/**
 * Backup on the phone: the S-22 actions bound to expo modules, plus the S-22 hook. Jest imports the inner files
 * (format, pack, service, auto, actions) directly. README.md in this folder.
 */
import Constants from 'expo-constants';

import { db, markTablesChanged, suspendLiveUpdates, useLive } from '@/db';
import { getSettings } from '@/db/repos/settings';
import { t } from '@/i18n';

import { TerpbookCrypto } from '../../modules/terpbook-crypto';
import { makeBackupActions } from './actions';
import { autoBackupFailedAt, backupReminderFor, type BackupReminder } from './auto';
import { installCodec, makeCodec } from './codec';
import { autoBackupMode, type AutoBackupMode } from './deviceStore';
import { installPbkdf2, makePbkdf2 } from './kdf';
import { clearBackupCache, expoAppFileIO, folderPort, nativeRng, pickBackupFile, pickBackupFolder, shareBackupFile, writeCacheFile } from './native';
import { hasBackupPassword, lastBackupInfo } from './service';

// A008 B-101: PBKDF2 in native code when the module is in this build and passes its self-check, else JS.
installPbkdf2(makePbkdf2(TerpbookCrypto));
// perf2: DEFLATE / AES-GCM / SHA-256 of the backup file in native code too (same self-check rule).
installCodec(makeCodec(TerpbookCrypto));

/** Notification re-planning after a backup / restore belongs to S3 (src/notifications); wired in app/_layout.tsx. */
let reminderHooks: { refresh: () => Promise<void>; afterRestore: () => Promise<void> } = {
  refresh: async () => {},
  afterRestore: async () => {},
};

/** Called once by the coordinator with S3's reminder sync (never throws). */
export function setBackupReminderHooks(hooks: typeof reminderHooks): void {
  reminderHooks = hooks;
}

export const backupActions = makeBackupActions({
  db,
  io: expoAppFileIO,
  rng: nativeRng,
  appVersion: Constants.expoConfig?.version ?? null,
  folder: folderPort,
  pickFolder: pickBackupFolder,
  pickFile: pickBackupFile,
  writeCache: (name, bytes) => {
    clearBackupCache();
    return writeCacheFile(name, bytes);
  },
  share: (uri) => shareBackupFile(uri, t('system:s22.backUpNow')),
  refreshReminders: () => reminderHooks.refresh().catch(() => {}),
  tablesChanged: markTablesChanged,
  suspendLive: suspendLiveUpdates,
  afterRestore: () => reminderHooks.afterRestore().catch(() => {}),
});

export { backupErrorText, backupReminder, backupReminderFor, autoBackupDue, AUTO_KEEP, REMIND_AFTER_DAYS, type BackupReminder } from './auto';
export { BackupError, validateBackupPassword, MIN_PASSWORD_LENGTH, BACKUP_KDF } from './format';
export { formatBytes, type MadeBackup, type OpenedBackup, type BackupStep } from './service';

export interface BackupStatus {
  hasPassword: boolean;
  last: { at: string; bytes: number | null } | null;
  autoBackup: AutoBackupMode;
  folderLabel: string | null;
  /** Last automatic backup failed (show "choose the folder again"). */
  autoFailedAt: string | null;
  reminder: BackupReminder;
}

/** S-22 state (and S-19 "Backup & restore · Dec 1"). */
export function useBackupStatus(): BackupStatus {
  'use no memo';
  return useLive(
    () => {
      const s = getSettings(db);
      return {
        hasPassword: hasBackupPassword(db),
        last: lastBackupInfo(db),
        autoBackup: autoBackupMode(db),
        folderLabel: s.backupFolderUri ? backupActions.folderLabel() : null,
        autoFailedAt: autoBackupFailedAt(db),
        reminder: backupReminderFor(db),
      };
    },
    [],
    ['settings', 'agencies'],
  );
}
