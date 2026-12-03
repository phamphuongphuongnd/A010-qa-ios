import { strToU8, zipSync } from 'fflate';

import { listAgencies } from '@/db/repos/agencies';
import { dumpAll } from '@/db/repos/data';
import { getSettings, updateSettings } from '@/db/repos/settings';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { loadSampleData } from '@/sample/load';
import { engine } from '@/services/engine';

import { makeBackupActions, type BackupEnv } from '../actions';
import { autoBackupDue, backupReminder, filesToPrune, runAutoBackup } from '../auto';
import { DEVICE_KEYS, autoBackupMode, getDeviceValue, setDeviceValue } from '../deviceStore';
import { seal, type BackupError } from '../format';
import { SCHEMA_VERSION, pack, unpack } from '../pack';
import {
  backupDump,
  backupFileName,
  buildBackup,
  formatBytes,
  hasBackupPassword,
  openBackup,
  restoreBackup,
  setBackupPassword,
  storedBackupKey,
} from '../service';
import { bytes, makeFakeFolder, makeFakeIO, testRng } from '../testing/fakes';

const ITER = 1000;
const errCode = async (p: Promise<unknown>) => p.then(() => 'ok', (e: BackupError) => e.code);
const deps = (db: AppDb) => ({ db, engine, today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' });

async function phoneWithData() {
  const db = makeTestDb();
  loadSampleData(deps(db));
  updateSettings(db, { onboarded: true, backupFolderUri: 'content://tree/old-phone' });
  const { io, files } = makeFakeIO({ 'invoices/LKS-100.pdf': bytes('%PDF lks-100'), 'invoices/MLLS-6.pdf': bytes('%PDF mlls') });
  await setBackupPassword(db, 'backup password', testRng, ITER);
  return { db, io, files };
}

describe('make a backup', () => {
  it('needs the backup password first', async () => {
    const db = makeTestDb();
    expect(hasBackupPassword(db)).toBe(false);
    expect(await errCode(buildBackup({ db, io: makeFakeIO().io, rng: testRng }))).toBe('no_password');
  });

  it("packs every row and PDF, leaves this phone's own settings out, names the file by time", async () => {
    const { db, io } = await phoneWithData();
    const made = await buildBackup({ db, io, rng: testRng, now: () => new Date(2026, 11, 1, 9, 5) });
    expect(made.fileName).toBe('Terpbook-backup-2026-12-01-0905.terpbook');
    expect(made.counts).toEqual({ agencies: 3, jobs: expect.any(Number), invoices: expect.any(Number), files: 2 });
    const keys = backupDump(db).settings.map((r) => r.key);
    expect(keys).not.toContain('onboarded');
    expect(keys).not.toContain('backupFolderUri');
    expect(keys.some((k) => k.startsWith('device.'))).toBe(false);
    expect(keys).toContain('business');
  });
});

describe('restore', () => {
  it('round trip: wrong password refused, then everything replaced, phone settings kept, last backup = file date', async () => {
    const { db: oldPhone, io: oldIo } = await phoneWithData();
    const made = await buildBackup({ db: oldPhone, io: oldIo, rng: testRng, now: () => new Date('2026-12-01T14:00:00Z') });

    const db = makeTestDb();
    updateSettings(db, { onboarded: true, backupFolderUri: 'content://tree/new-phone' });
    const { io, files } = makeFakeIO({ 'invoices/OLD-1.pdf': bytes('old') });
    expect(await errCode(openBackup(db, made.bytes, 'not it'))).toBe('wrong_password');

    const opened = await openBackup(db, made.bytes, 'backup password');
    expect(opened.counts.agencies).toBe(3);
    expect(listAgencies(db)).toHaveLength(0); // nothing changed yet

    const changed: string[] = [];
    await restoreBackup({ db, io, rng: testRng, tablesChanged: (t) => changed.push(...t) }, opened);
    expect(listAgencies(db).map((a) => a.name)).toEqual(['Bridge Access Network', 'Lakeside Interpreting', 'Metro Legal Language Services']);
    expect([...files.keys()].sort()).toEqual(['invoices/LKS-100.pdf', 'invoices/MLLS-6.pdf']);
    const s = getSettings(db);
    expect(s.backupFolderUri).toBe('content://tree/new-phone');
    expect(s.business.yourName).toBe('Alex Rivera');
    expect(s.lastBackupAt).toBe(made.createdAt);
    expect(s.lastBackupBytes).toBe(made.bytes.length);
    expect(storedBackupKey(db)).not.toBeNull(); // the file's password now makes this phone's backups
    expect(changed).toContain('jobs');
    expect(dumpAll(db).jobs.length).toBe(dumpAll(oldPhone).jobs.length);
  });

  it('a failing file write leaves the old data and files untouched', async () => {
    const { db: oldPhone, io: oldIo } = await phoneWithData();
    const opened = await openBackup(oldPhone, (await buildBackup({ db: oldPhone, io: oldIo, rng: testRng })).bytes, 'backup password');
    const db = makeTestDb();
    const { io, files } = makeFakeIO({ 'invoices/OLD-1.pdf': bytes('old') });
    io.failWrites = true;
    await expect(restoreBackup({ db, io, rng: testRng }, opened)).rejects.toThrow('disk');
    expect([...files.keys()]).toEqual(['invoices/OLD-1.pdf']);
    expect(listAgencies(db)).toHaveLength(0);
  });

  it('refuses other apps, newer schemas and damaged zips', async () => {
    const { db } = await phoneWithData();
    const key = storedBackupKey(db)!;
    const other = seal(zipSync({ 'manifest.json': strToU8(JSON.stringify({ app: 'evenlease', pack: 1, schema: 1, files: {} })) }), key, testRng);
    expect(await errCode(openBackup(db, other, 'backup password'))).toBe('not_backup');
    const zip = pack({ dump: backupDump(db), files: {}, createdAt: 'x' });
    const newer = unpack(zip).manifest;
    const bumped = zipSync({ 'manifest.json': strToU8(JSON.stringify({ ...newer, schema: SCHEMA_VERSION + 1 })), 'data.json': strToU8('{}') });
    expect(await errCode(openBackup(db, seal(bumped, key, testRng), 'backup password'))).toBe('newer_version');
    expect(await errCode(openBackup(db, seal(strToU8('not a zip'), key, testRng), 'backup password'))).toBe('corrupt');
  });
});

describe('automatic backup + actions', () => {
  const now = new Date('2026-12-08T15:00:00Z');

  it('is due weekly with a folder; prunes only our files beyond the newest 3', () => {
    expect(autoBackupDue('off', { backupFolderUri: 'x', lastBackupAt: null }, now)).toBe(false);
    expect(autoBackupDue('weekly', { backupFolderUri: null, lastBackupAt: null }, now)).toBe(false);
    expect(autoBackupDue('weekly', { backupFolderUri: 'x', lastBackupAt: null }, now)).toBe(true);
    expect(autoBackupDue('weekly', { backupFolderUri: 'x', lastBackupAt: '2026-12-02T15:00:00Z' }, now)).toBe(false);
    expect(autoBackupDue('weekly', { backupFolderUri: 'x', lastBackupAt: '2026-12-01T15:00:00Z' }, now)).toBe(true);
    const names = ['notes.txt', ...[1, 2, 3, 4, 5].map((d) => `Terpbook-backup-2026-12-0${d}-0900.terpbook`)];
    expect(filesToPrune(names)).toEqual(['Terpbook-backup-2026-12-02-0900.terpbook', 'Terpbook-backup-2026-12-01-0900.terpbook']);
  });

  it('weekly on: picks a folder, backs up at once, then only when due; a lost folder is remembered', async () => {
    const { db, io } = await phoneWithData();
    updateSettings(db, { backupFolderUri: null });
    const folder = makeFakeFolder();
    const env: BackupEnv = {
      db,
      io,
      rng: testRng,
      now: () => now,
      folder: () => folder.port,
      pickFolder: async () => ({ uri: 'content://tree/drive', label: 'Terpbook' }),
      pickFile: async () => null,
      writeCache: () => 'cache://x',
      share: async () => true,
      refreshReminders: async () => {},
      tablesChanged: () => {},
    };
    const actions = makeBackupActions(env);
    expect(await actions.setAutomatic('weekly')).toBe('done');
    expect(autoBackupMode(db)).toBe('weekly');
    expect(actions.folderLabel()).toBe('Terpbook');
    expect(folder.files.size).toBe(1);
    expect(await actions.runAutoIfDue()).toBe('not_due');

    folder.setGone(true);
    expect(await runAutoBackup({ db, io, rng: testRng, now: () => now }, () => folder.port, { force: true })).toBe('failed');
    expect(getDeviceValue(db, DEVICE_KEYS.autoBackupFailedAt)).not.toBeNull();
    expect(await actions.setAutomatic('off')).toBe('off');
    expect(autoBackupMode(db)).toBe('off');
  });

  it('back up now without a folder → share sheet; only "I saved it" records the backup (B-68)', async () => {
    const { db, io } = await phoneWithData();
    updateSettings(db, { backupFolderUri: null, lastBackupAt: null });
    setDeviceValue(db, DEVICE_KEYS.autoBackup, null);
    const actions = makeBackupActions({
      db,
      io,
      rng: testRng,
      folder: () => makeFakeFolder().port,
      pickFolder: async () => null,
      pickFile: async () => null,
      writeCache: () => 'cache://x',
      share: async () => true,
      refreshReminders: async () => {},
      tablesChanged: () => {},
    });
    const r = await actions.backUpNow();
    expect(r.where).toBe('shared');
    expect(getSettings(db).lastBackupAt).toBeNull();
    if (r.where === 'shared') await actions.confirmShared(r.made);
    expect(getSettings(db).lastBackupAt).not.toBeNull();
  });

  it('reminds after 30 days (never backed up: 30 days after the first real agency)', () => {
    const n = new Date('2026-12-02T12:00:00Z');
    expect(backupReminder('2026-11-01T12:00:00Z', null, n)).toEqual({ due: true, days: 31 });
    expect(backupReminder('2026-11-02T12:00:00Z', null, n)).toEqual({ due: false, days: 30 });
    expect(backupReminder(null, null, n)).toEqual({ due: false, days: null });
    expect(backupReminder(null, '2026-10-01T00:00:00Z', n)).toEqual({ due: true, days: null });
  });

  it('formats sizes like the Files app', () => {
    expect(formatBytes(400_000)).toBe('0.4 MB');
    expect(formatBytes(85_000)).toBe('85 KB');
    expect(backupFileName(new Date(2026, 0, 2, 3, 4))).toBe('Terpbook-backup-2026-01-02-0304.terpbook');
  });
});
