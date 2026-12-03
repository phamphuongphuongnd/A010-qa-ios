/**
 * S-22 buttons as one object per environment: `makeBackupActions(env)` — the phone's instance is `backupActions` in
 * ./index.ts, tests pass fakes. Every action that surely saved a file updates "Last backup" and re-plans reminders.
 */
import { getSettings, updateSettings } from '@/db/repos/settings';
import type { AppDb } from '@/db/types';

import { runAutoBackup, type AutoResult, type FolderPort } from './auto';
import { DEVICE_KEYS, getDeviceValue, setDeviceValue } from './deviceStore';
import { readableFolderLabel } from './folderName';
import { readHeader, type Rng } from './format';
import {
  buildBackup,
  openBackup,
  recordBackup,
  restoreBackup,
  setBackupPassword,
  type AppFileIO,
  type BackupDeps,
  type MadeBackup,
  type OnStep,
  type OpenedBackup,
} from './service';

export interface BackupEnv {
  db: AppDb;
  io: AppFileIO;
  rng: Rng;
  appVersion?: string | null;
  now?: () => Date;
  folder: (uri: string) => FolderPort;
  pickFolder: () => Promise<{ uri: string; label: string } | null>;
  pickFile: () => Promise<Uint8Array | null>;
  writeCache: (name: string, bytes: Uint8Array) => string;
  /** false when the phone has no share sheet. */
  share: (uri: string) => Promise<boolean>;
  /** Re-plan reminders (never throws). */
  refreshReminders: () => Promise<void>;
  /** Open screens re-read these tables (@/db markTablesChanged) — restore's truncating deletes send no change event. */
  tablesChanged: (tables: readonly string[]) => void;
  /** Hold screen refreshes while a restore runs (@/db suspendLiveUpdates). */
  suspendLive?: () => () => void;
  /** After a restore: re-plan notifications for the restored data (never throws). */
  afterRestore?: () => Promise<void>;
}

/**
 * 'folder' = written and recorded. 'shared' = the share sheet closed, but Android / iOS don't say whether the file
 * was saved anywhere or the sheet was cancelled (A008 B-68) → nothing recorded yet: S-22 asks, then `confirmShared(made)`.
 */
export type BackUpResult = { where: 'folder' | 'shared'; made: MadeBackup } | { where: 'not_shared' };

export function makeBackupActions(env: BackupEnv) {
  const deps = (): BackupDeps => ({
    db: env.db,
    io: env.io,
    rng: env.rng,
    appVersion: env.appVersion,
    now: env.now,
    tablesChanged: env.tablesChanged,
    suspendLive: env.suspendLive,
  });

  return {
    /** First backup: password typed twice (validate with `validateBackupPassword`), derived once, kept on the phone. */
    setPassword: (password: string) => setBackupPassword(env.db, password, env.rng),

    /** "Back up now": into the picked folder when automatic backup has one, else the share sheet. */
    async backUpNow(onStep?: OnStep): Promise<BackUpResult> {
      const made = await buildBackup(deps(), onStep);
      const { backupFolderUri } = getSettings(env.db);
      if (backupFolderUri) {
        await env.folder(backupFolderUri).write(made.fileName, made.bytes);
        recordBackup(env.db, made);
        await env.refreshReminders();
        return { where: 'folder', made };
      }
      const uri = env.writeCache(made.fileName, made.bytes);
      if (!(await env.share(uri))) return { where: 'not_shared' };
      return { where: 'shared', made };
    },

    /** The user said the shared file was saved (Drive, Files, email…): now it counts as "Last backup". */
    async confirmShared(made: Pick<MadeBackup, 'createdAt' | 'bytes'>): Promise<void> {
      recordBackup(env.db, made);
      await env.refreshReminders();
    },

    /** "Automatic backup: Weekly" (picks the folder first when none) / "Off". Weekly runs one backup right away. */
    async setAutomatic(mode: 'off' | 'weekly'): Promise<AutoResult | 'cancelled'> {
      if (mode === 'off') {
        setDeviceValue(env.db, DEVICE_KEYS.autoBackup, 'off');
        env.tablesChanged(['settings']);
        return 'off';
      }
      if (!getSettings(env.db).backupFolderUri) {
        const picked = await env.pickFolder();
        if (!picked) return 'cancelled';
        updateSettings(env.db, { backupFolderUri: picked.uri });
        setDeviceValue(env.db, DEVICE_KEYS.backupFolderLabel, picked.label);
      }
      setDeviceValue(env.db, DEVICE_KEYS.autoBackup, 'weekly');
      const r = await runAutoBackup(deps(), env.folder, { force: true });
      env.tablesChanged(['settings']);
      await env.refreshReminders();
      return r;
    },

    /** "Change folder" (also the fix after "couldn't reach the folder"). */
    async changeFolder(): Promise<boolean> {
      const picked = await env.pickFolder();
      if (!picked) return false;
      updateSettings(env.db, { backupFolderUri: picked.uri });
      setDeviceValue(env.db, DEVICE_KEYS.backupFolderLabel, picked.label);
      setDeviceValue(env.db, DEVICE_KEYS.autoBackupFailedAt, null);
      env.tablesChanged(['settings']);
      return true;
    },

    /** S-22 "Folder: Google Drive › Terpbook". */
    folderLabel(): string | null {
      const label = getDeviceValue(env.db, DEVICE_KEYS.backupFolderLabel);
      return label ? readableFolderLabel(label, getSettings(env.db).backupFolderUri) : null;
    },

    /** Weekly backup if due (app start / background task / back to the front). */
    runAutoIfDue: () => runAutoBackup(deps(), env.folder),

    /**
     * "Restore from backup" step 1: pick the file and check it is a backup this app can open (throws BackupError
     * not_backup / newer_version / corrupt before asking for the password). null = cancelled.
     */
    async pickRestoreFile(): Promise<Uint8Array | null> {
      const bytes = await env.pickFile();
      if (bytes) readHeader(bytes);
      return bytes;
    },

    /** Step 2: password → decrypted + checked, nothing changed yet (the confirm shows its date and counts). */
    open: (file: Uint8Array, password: string, onStep?: OnStep): Promise<OpenedBackup> => openBackup(env.db, file, password, onStep),

    /** Step 3: "Replace". */
    async restore(opened: OpenedBackup, onStep?: OnStep): Promise<void> {
      await restoreBackup(deps(), opened, onStep);
      await (env.afterRestore ?? env.refreshReminders)();
    },
  };
}

export type BackupActions = ReturnType<typeof makeBackupActions>;
