/**
 * perf2: the backup file's byte work through the codec (native on the phone) — known answers, the zip both ways with
 * fflate (older app versions), files made by either codec / by the old JS packer open everywhere, SQL restore.
 */
import { createCipheriv, createHash } from 'node:crypto';
import { crc32 as zlibCrc32, deflateRawSync } from 'node:zlib';

import { gcm } from '@noble/ciphers/aes.js';
import { hexToBytes } from '@noble/hashes/utils.js';
import { inflateSync, strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import { getRateProfile, listAgencies } from '@/db/repos/agencies';
import { readStoredRateProfile } from '@/db/rulesRead';
import { countDataJson, dumpAll, replaceAllData, replaceAllDataJson } from '@/db/repos/data';
import { updateSettings } from '@/db/repos/settings';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { loadSampleData } from '@/sample/load';
import { engine } from '@/services/engine';

import { SELF_CHECK, crc32, installCodec, jsCodec, makeCodec, nativeCodecMatches, resetCodec, type NativeCodec } from '../codec';
import { open, seal } from '../format';
import { pack, unpack } from '../pack';
import { backupDump, backupDumpJson, buildBackup, openBackup, restoreBackup, setBackupPassword, storedBackupKey } from '../service';
import { bytes, makeFakeIO, testRng } from '../testing/fakes';
import { nodeNativeCodec } from '../testing/nodeCodec';
import { entryBytes, entryText, readZip, writeZip } from '../zip';

const deps = (db: AppDb) => ({ db, engine, today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' });

afterEach(() => resetCodec());

describe('self-check answers', () => {
  it('match Node zlib / crypto and @noble', () => {
    const text = Buffer.from(SELF_CHECK.text, 'utf8');
    expect(text.length).toBe(SELF_CHECK.textSize);
    expect(zlibCrc32(text) >>> 0).toBe(SELF_CHECK.textCrc);
    expect(crc32(new Uint8Array(text))).toBe(SELF_CHECK.textCrc);
    expect(deflateRawSync(text, { level: 6 }).toString('hex')).toBe(SELF_CHECK.deflated);
    expect(strFromU8(inflateSync(hexToBytes(SELF_CHECK.deflated)))).toBe(SELF_CHECK.text);
    expect(createHash('sha256').update(text).digest('hex')).toBe(SELF_CHECK.textSha256);
    const g = SELF_CHECK.gcm;
    expect(Buffer.from(hexToBytes(g.aad)).toString()).toBe('terpbook-gcm-self-check');
    const c = createCipheriv('aes-256-gcm', hexToBytes(g.key), hexToBytes(g.nonce));
    c.setAAD(hexToBytes(g.aad));
    expect(Buffer.concat([c.update(hexToBytes(g.plain)), c.final(), c.getAuthTag()]).toString('hex')).toBe(g.sealed);
    expect(Buffer.from(gcm(hexToBytes(g.key), hexToBytes(g.nonce), hexToBytes(g.aad)).encrypt(hexToBytes(g.plain))).toString('hex')).toBe(g.sealed);
  });

  it('a correct native codec passes; a wrong, partial or throwing one fails and JS is used', async () => {
    expect(await nativeCodecMatches(nodeNativeCodec)).toBe(true);
    const wrongCrc: NativeCodec = { ...nodeNativeCodec, crc32: async () => 1 };
    const zlibHeader: NativeCodec = { ...nodeNativeCodec, deflateRaw: async (d) => new Uint8Array([0x78, 0x9c, ...deflateRawSync(d)]) };
    const openIgnoresTag: NativeCodec = { ...nodeNativeCodec, aesGcmOpen: async () => hexToBytes(SELF_CHECK.gcm.plain) };
    const oldBuild = { pbkdf2Sha256: async () => '' } as unknown as NativeCodec; // made before perf2
    for (const bad of [wrongCrc, zlibHeader, openIgnoresTag, oldBuild]) expect(await nativeCodecMatches(bad)).toBe(false);

    let calls = 0;
    const counting: NativeCodec = { ...wrongCrc, sha256Hex: async (d) => (calls++, nodeNativeCodec.sha256Hex(d)) };
    const c = makeCodec(counting);
    expect(await c.usesNative()).toBe(false);
    calls = 0;
    expect(await c.sha256Hex(bytes('abc'))).toBe(await jsCodec.sha256Hex(bytes('abc')));
    expect(calls).toBe(0); // the failed module is not used at all
  });

  it('a native call that throws later is redone in JS', async () => {
    let fail = false;
    const flaky: NativeCodec = {
      ...nodeNativeCodec,
      inflateRawText: async (d, n) => {
        if (fail) throw new Error('native broke');
        return nodeNativeCodec.inflateRawText(d, n);
      },
    };
    const c = makeCodec(flaky);
    expect(await c.usesNative()).toBe(true);
    fail = true;
    const packed = await c.deflateText('héllo', 6);
    expect(await c.inflateText(packed.data, packed.size)).toBe('héllo');
  });
});

describe('zip', () => {
  const entries = [
    { name: 'data.json', text: '{"jobs":[]}'.repeat(50), level: 6 },
    { name: 'files/invoices/LKS-1.pdf', bytes: bytes('%PDF-1.4 stored'), level: 0 },
    { name: 'files/invoices/notes.txt', bytes: bytes('deflated '.repeat(30)), level: 6 },
    { name: 'files/invoices/Café-№1.pdf', bytes: bytes('%PDF utf-8 name'), level: 0 },
    { name: 'empty.json', text: '', level: 6 },
  ];

  it.each([
    ['JS', jsCodec],
    ['native', makeCodec(nodeNativeCodec)],
  ])('what it writes (%s codec) is read by fflate, as older app versions do', async (_, c) => {
    const zip = await writeZip(entries, c);
    const out = unzipSync(zip);
    expect(Object.keys(out)).toEqual(entries.map((e) => e.name));
    for (const e of entries) expect(Buffer.from(out[e.name]!).toString()).toBe(e.text ?? Buffer.from(e.bytes!).toString());
  });

  it('reads what fflate wrote (files made by older app versions), stored and deflated', async () => {
    const zip = zipSync({
      'data.json': [strToU8('{"a":"é"}'.repeat(40)), { level: 6 }],
      'files/invoices/X.pdf': [strToU8('%PDF'), { level: 0 }],
      'files/invoices/Café.pdf': [strToU8('%PDF 2'), { level: 0 }],
    });
    for (const c of [jsCodec, makeCodec(nodeNativeCodec)]) {
      const read = readZip(zip);
      expect([...read.keys()]).toEqual(['data.json', 'files/invoices/X.pdf', 'files/invoices/Café.pdf']);
      expect(await entryText(read.get('data.json')!, c)).toBe('{"a":"é"}'.repeat(40));
      expect(Buffer.from(await entryBytes(read.get('files/invoices/X.pdf')!, c)).toString()).toBe('%PDF');
    }
  });

  it('refuses what is not a zip', () => {
    expect(() => readZip(bytes('not a zip at all, just text'))).toThrow();
    expect(() => readZip(new Uint8Array(0))).toThrow();
  });
});

describe('backup files: perf2 ↔ old app, native ↔ JS', () => {
  async function phone() {
    const db = makeTestDb();
    loadSampleData(deps(db));
    updateSettings(db, { onboarded: true, backupFolderUri: 'content://tree/old' });
    const { io } = makeFakeIO({ 'invoices/LKS-100.pdf': bytes('%PDF lks-100'), 'invoices/MLLS-6.pdf': bytes('%PDF mlls') });
    await setBackupPassword(db, 'backup password', testRng, 1000);
    return { db, io };
  }

  it('data.json built by SQLite is JSON.stringify of the JS dump, byte for byte', async () => {
    const { db } = await phone();
    const { json, counts } = await backupDumpJson(db);
    expect(json).toBe(JSON.stringify(backupDump(db)));
    expect(counts.jobs).toBe(dumpAll(db).jobs.length);
    expect(counts.settings).toBe(backupDump(db).settings.length);
  });

  it.each([
    ['native', 'JS'],
    ['JS', 'native'],
  ])('a file made with the %s codec opens and restores with the %s codec', async (made, opened) => {
    const { db, io } = await phone();
    const use = (k: string) => (k === 'native' ? installCodec(makeCodec(nodeNativeCodec)) : resetCodec());
    use(made);
    const file = await buildBackup({ db, io, rng: testRng });
    use(opened);
    const target = makeTestDb();
    const fresh = makeFakeIO();
    const o = await openBackup(target, file.bytes, 'backup password');
    expect(o.counts).toEqual({ agencies: 3, jobs: dumpAll(db).jobs.length, invoices: dumpAll(db).invoices.length });
    await restoreBackup({ db: target, io: fresh.io, rng: testRng }, o);
    expect([...fresh.files.keys()].sort()).toEqual(['invoices/LKS-100.pdf', 'invoices/MLLS-6.pdf']);
    const a = dumpAll(db);
    const b = dumpAll(target);
    for (const k of Object.keys(a) as (keyof typeof a)[]) if (k !== 'settings') expect(b[k]).toEqual(a[k]);
  });

  it('a file made by the old app (fflate + JS GCM) opens; a new file opens in the old app', async () => {
    const { db, io } = await phone();
    const key = storedBackupKey(db)!;
    const oldFile = seal(pack({ dump: backupDump(db), files: { 'invoices/A.pdf': bytes('%PDF a') }, createdAt: '2026-11-01T09:00:00.000-05:00' }), key, testRng);
    installCodec(makeCodec(nodeNativeCodec));
    const target = makeTestDb();
    const o = await openBackup(target, oldFile, 'backup password');
    expect(o.createdAt).toBe('2026-11-01T09:00:00.000-05:00');
    await restoreBackup({ db: target, io: makeFakeIO().io, rng: testRng }, o);
    expect(listAgencies(target)).toHaveLength(3);

    const newFile = await buildBackup({ db, io, rng: testRng });
    const old = unpack(open(newFile.bytes, key)); // what an older app version runs
    expect(old.dump).toEqual(backupDump(db));
    expect(Object.keys(old.files).sort()).toEqual(['invoices/LKS-100.pdf', 'invoices/MLLS-6.pdf']);
    expect(old.manifest.counts.jobs).toBe(dumpAll(db).jobs.length);
  });

  it('damaged data is refused (corrupt), wrong data.json too', async () => {
    const { db, io } = await phone();
    installCodec(makeCodec(nodeNativeCodec));
    const file = await buildBackup({ db, io, rng: testRng });
    const flipped = file.bytes.slice();
    flipped[flipped.length - 20]! ^= 1;
    await expect(openBackup(db, flipped, 'backup password')).rejects.toMatchObject({ code: 'corrupt' });
    const key = storedBackupKey(db)!;
    const notData = seal(zipSync({ 'manifest.json': strToU8(JSON.stringify({ app: 'terpbook', pack: 1, schema: 1, files: {} })), 'data.json': strToU8('{"agencies":{}}') }), key, testRng);
    await expect(openBackup(db, notData, 'backup password')).rejects.toMatchObject({ code: 'corrupt' });
    const badJson = seal(zipSync({ 'manifest.json': strToU8(JSON.stringify({ app: 'terpbook', pack: 1, schema: 1, files: {} })), 'data.json': strToU8('{"agencies":[') }), key, testRng);
    await expect(openBackup(db, badJson, 'backup password')).rejects.toMatchObject({ code: 'corrupt' });
  });
});

describe('replaceAllDataJson', () => {
  it('same rows as replaceAllData, including a table whose rows differ (row-by-row path)', async () => {
    const src = makeTestDb();
    loadSampleData(deps(src));
    const dump = dumpAll(src);
    const a = makeTestDb();
    replaceAllData(a, dump);
    // A file where one expense row lacks optional properties: those take their SQL defaults, as before.
    const ragged = { ...dump, expenses: dump.expenses.map((e, i) => (i === 0 ? { ...e, note: undefined } : e)) };
    const b = makeTestDb();
    await replaceAllDataJson(b, JSON.stringify(ragged), (s) => s);
    const c = makeTestDb();
    replaceAllData(c, JSON.parse(JSON.stringify(ragged)));
    expect(dumpAll(b)).toEqual(dumpAll(c));
    const d = makeTestDb();
    await replaceAllDataJson(d, JSON.stringify(dump), (s) => s);
    expect(dumpAll(d)).toEqual(dumpAll(a));
  });

  it('a bad row rolls everything back', async () => {
    const src = makeTestDb();
    loadSampleData(deps(src));
    const dump = dumpAll(src);
    const db = makeTestDb();
    loadSampleData(deps(db));
    const before = dumpAll(db);
    const bad = { ...dump, jobs: [...dump.jobs, { ...dump.jobs[0]!, id: 99999, type: null }] };
    await expect(replaceAllDataJson(db, JSON.stringify(bad), (s) => s)).rejects.toThrow();
    expect(dumpAll(db)).toEqual(before);
  });

  // perf3: columns from the first row; only the columns where a missing property would differ are counted.
  it('rows missing properties at any position: same rows as replaceAllData', async () => {
    const src = makeTestDb();
    loadSampleData(deps(src));
    const dump = dumpAll(src);
    const last = dump.jobs.length - 1;
    const strip = <T extends object>(row: T, ...keys: string[]) => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k))) as T;
    const files = [
      // NOT NULL with a default, missing from a later row only (bulk insert fails → row by row → the default).
      { ...dump, jobs: dump.jobs.map((j, i) => (i === last ? strip(j, 'team', 'milesTenths') : j)) },
      // Missing from the first row only (present in the others).
      { ...dump, jobs: dump.jobs.map((j, i) => (i === 0 ? strip(j, 'note') : j)) },
      // Nullable without default, missing from a middle row.
      { ...dump, expenses: dump.expenses.map((e, i) => (i === 1 ? strip(e, 'note') : e)) },
      // Missing from every row: the SQL default for all.
      { ...dump, jobs: dump.jobs.map((j) => strip(j, 'milesTenths')) },
    ];
    for (const file of files) {
      const a = makeTestDb();
      await replaceAllDataJson(a, JSON.stringify(file), (s) => s);
      const b = makeTestDb();
      replaceAllData(b, JSON.parse(JSON.stringify(file)));
      expect(dumpAll(a)).toEqual(dumpAll(b));
    }
  });

  it('a row pointing at a missing parent rolls back; foreign keys are on again after', async () => {
    const src = makeTestDb();
    loadSampleData(deps(src));
    const dump = dumpAll(src);
    const db = makeTestDb();
    loadSampleData(deps(db));
    const before = dumpAll(db);
    const orphan = { ...dump, expenses: [...dump.expenses, { ...dump.expenses[0]!, id: 99999, jobId: 424242 }] };
    await expect(replaceAllDataJson(db, JSON.stringify(orphan), (s) => s)).rejects.toThrow(/FOREIGN KEY/);
    expect(dumpAll(db)).toEqual(before);
    expect((db as unknown as { $client: { pragma(s: string): { foreign_keys: number }[] } }).$client.pragma('foreign_keys')[0]!.foreign_keys).toBe(1);
    // and a good file still goes in after that
    await replaceAllDataJson(db, JSON.stringify(dump), (s) => s);
    expect(dumpAll(db).jobs).toEqual(dump.jobs);
  });
});

describe('rate profiles on restore (perf3: reads skip zod, so a restore checks them)', () => {
  const sample = () => {
    const src = makeTestDb();
    loadSampleData(deps(src));
    return dumpAll(src);
  };

  it('an invalid profile in the file: both restore paths throw and roll back', async () => {
    const dump = sample();
    const bad = { ...dump, rate_profiles: dump.rate_profiles.map((r, i) => (i === 0 ? { ...r, rules: { ...r.rules, baseRateCents: -5 } } : r)) };
    const db = makeTestDb();
    loadSampleData(deps(db));
    const before = dumpAll(db);
    await expect(replaceAllDataJson(db, JSON.stringify(bad), (s) => s)).rejects.toThrow(/Invalid rate profile/);
    expect(dumpAll(db)).toEqual(before);
    expect(() => replaceAllData(db, JSON.parse(JSON.stringify(bad)))).toThrow(/Invalid rate profile/);
    expect(dumpAll(db)).toEqual(before);
  });

  it('a profile with an unknown property is stored as the validated shape', async () => {
    const dump = sample();
    const extra = { ...dump, rate_profiles: dump.rate_profiles.map((r) => ({ ...r, rules: { ...r.rules, fromTheFuture: true } })) };
    const db = makeTestDb();
    await replaceAllDataJson(db, JSON.stringify(extra), (s) => s);
    expect(dumpAll(db).rate_profiles).toEqual(dump.rate_profiles);
    expect(getRateProfile(db, dump.rate_profiles[0]!.agencyId)).toEqual(dump.rate_profiles[0]!.rules);
  });

  it('reading a stored profile (no zod): something that is not a profile throws', () => {
    expect(() => readStoredRateProfile('{"version":2}')).toThrow();
    expect(() => readStoredRateProfile('[]')).toThrow();
    const p = sample().rate_profiles[0]!.rules;
    expect(readStoredRateProfile(JSON.stringify(p))).toEqual(p);
  });
});

describe('countDataJson (opening a file)', () => {
  it('counts an object with agencies / jobs arrays; anything else is null', async () => {
    const db = makeTestDb();
    expect(await countDataJson(db, '{"agencies":[{}],"jobs":[{},{}],"invoices":[{}]}')).toEqual({ agencies: 1, jobs: 2, invoices: 1 });
    expect(await countDataJson(db, new TextEncoder().encode('{"agencies":[],"jobs":[]}'))).toEqual({ agencies: 0, jobs: 0, invoices: 0 });
    for (const bad of ['not json', '{"agencies":[],"jobs":[]', '[1,2]', '{"agencies":{},"jobs":[]}', '{"jobs":[]}', "{agencies:[],jobs:[]}", '']) {
      expect(await countDataJson(db, bad)).toBeNull();
    }
  });
});
