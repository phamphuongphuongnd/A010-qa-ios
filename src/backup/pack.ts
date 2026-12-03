/**
 * Inside the encrypted envelope: a zip with
 *   manifest.json — format, schema version, creation time, counts, and size + SHA-256 of every file
 *   data.json     — every table row (1C `dumpAll`, minus this phone's own settings)
 *   files/…       — the invoice PDFs under invoices/, same relative paths
 * PDFs are stored without recompression; JSON is deflated.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';

import type { DataDump } from '@/db/repos/data';
import { assertAppPath } from '@/files/paths';

import journal from '../../drizzle/meta/_journal.json';
import { codec } from './codec';
import { BackupError } from './format';
import { entryBytes, entryText, readZip, writeZip, type ZipEntry, type ZipInput } from './zip';

/** Database schema version = number of migrations this app ships. A file from a newer schema can't be restored. */
export const SCHEMA_VERSION = journal.entries.length;
export const PACK_FORMAT = 1;

export interface BackupCounts {
  agencies: number;
  jobs: number;
  invoices: number;
}

export interface Manifest {
  app: 'terpbook';
  pack: number;
  schema: number;
  createdAt: string;
  appVersion: string | null;
  counts: BackupCounts & { files: number };
  files: Record<string, { size: number; sha256: string }>;
}

export interface PackInput {
  dump: DataDump;
  /** Relative path (invoices/…) → bytes. */
  files: Record<string, Uint8Array>;
  createdAt: string;
  appVersion?: string | null;
}

const STORED = /\.(jpe?g|png|webp|heic|pdf|zip)$/i;

/** Rows the S-22 confirm text talks about ("3 agencies · 25 jobs · 7 invoices"). */
export function countDump(dump: DataDump): BackupCounts {
  return { agencies: dump.agencies?.length ?? 0, jobs: dump.jobs?.length ?? 0, invoices: dump.invoices?.length ?? 0 };
}

/** The original packer (fflate, all JS) — the reference the tests make "old app" files with. The app uses packBackup. */
export function pack(input: PackInput): Uint8Array {
  const manifest: Manifest = {
    app: 'terpbook',
    pack: PACK_FORMAT,
    schema: SCHEMA_VERSION,
    createdAt: input.createdAt,
    appVersion: input.appVersion ?? null,
    counts: { ...countDump(input.dump), files: Object.keys(input.files).length },
    files: {},
  };
  const zip: Zippable = { 'data.json': [strToU8(JSON.stringify(input.dump)), { level: 6 }] };
  for (const [path, bytes] of Object.entries(input.files)) {
    assertAppPath(path);
    manifest.files[path] = { size: bytes.length, sha256: bytesToHex(sha256(bytes)) };
    zip[`files/${path}`] = [bytes, { level: STORED.test(path) ? 0 : 6 }];
  }
  zip['manifest.json'] = [strToU8(JSON.stringify(manifest)), { level: 6 }];
  return zipSync(zip);
}

export interface Unpacked {
  manifest: Manifest;
  dump: DataDump;
  files: Record<string, Uint8Array>;
}

/** The original unpacker (fflate, all JS) — reference for the tests. The app uses unpackBackup. */
export function unpack(zipBytes: Uint8Array): Unpacked {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(zipBytes);
  } catch {
    throw new BackupError('corrupt', 'zip');
  }
  const parse = <T>(name: string): T => {
    const e = entries[name];
    if (!e) throw new BackupError('corrupt', `missing ${name}`);
    try {
      return JSON.parse(strFromU8(e)) as T;
    } catch {
      throw new BackupError('corrupt', `bad ${name}`);
    }
  };
  const manifest = parse<Manifest>('manifest.json');
  if (manifest.app !== 'terpbook') throw new BackupError('not_backup');
  if (manifest.pack > PACK_FORMAT || manifest.schema > SCHEMA_VERSION) throw new BackupError('newer_version');
  const dump = parse<DataDump>('data.json');
  if (!dump || typeof dump !== 'object' || !Array.isArray(dump.agencies) || !Array.isArray(dump.jobs)) throw new BackupError('corrupt', 'dump');

  const files: Record<string, Uint8Array> = {};
  for (const [path, meta] of Object.entries(manifest.files ?? {})) {
    try {
      assertAppPath(path);
    } catch {
      throw new BackupError('corrupt', 'path');
    }
    const bytes = entries[`files/${path}`];
    if (!bytes || bytes.length !== meta.size || bytesToHex(sha256(bytes)) !== meta.sha256) throw new BackupError('corrupt', 'file');
    files[path] = bytes;
  }
  return { manifest, dump, files };
}

// ---------------------------------------------------------------------------
// perf2: the same zip, made / read through the codec (native on the phone, off the JS thread)
// ---------------------------------------------------------------------------

export interface PackJsonInput {
  /** data.json as text or its UTF-8 bytes (`dumpJson`): never parsed or re-encoded in JS. */
  dataJson: string | Uint8Array;
  counts: BackupCounts;
  files: Record<string, Uint8Array>;
  createdAt: string;
  appVersion?: string | null;
}

/** Same entries, names, levels and manifest as `pack` (data.json, files/…, manifest.json). */
export async function packBackup(input: PackJsonInput): Promise<Uint8Array> {
  const c = codec();
  const manifest: Manifest = {
    app: 'terpbook',
    pack: PACK_FORMAT,
    schema: SCHEMA_VERSION,
    createdAt: input.createdAt,
    appVersion: input.appVersion ?? null,
    counts: { ...input.counts, files: Object.keys(input.files).length },
    files: {},
  };
  const data = input.dataJson;
  const entries: ZipInput[] = [typeof data === 'string' ? { name: 'data.json', text: data, level: 6 } : { name: 'data.json', bytes: data, level: 6 }];
  for (const [path, bytes] of Object.entries(input.files)) {
    assertAppPath(path);
    manifest.files[path] = { size: bytes.length, sha256: await c.sha256Hex(bytes) };
    entries.push({ name: `files/${path}`, bytes, level: STORED.test(path) ? 0 : 6 });
  }
  entries.push({ name: 'manifest.json', text: JSON.stringify(manifest), level: 6 });
  return writeZip(entries, c);
}

export interface UnpackedJson {
  manifest: Manifest;
  /** data.json as UTF-8 bytes (checked, counted and restored by SQLite: never a JS string). */
  dataJson: Uint8Array;
  files: Record<string, Uint8Array>;
}

/** Unzips and checks the manifest and every file (size + hash, safe paths) — as `unpack`, data.json left as text. */
export async function unpackBackup(zipBytes: Uint8Array): Promise<UnpackedJson> {
  const c = codec();
  let entries: Map<string, ZipEntry>;
  try {
    entries = readZip(zipBytes);
  } catch {
    throw new BackupError('corrupt', 'zip');
  }
  const text = async (name: string): Promise<string> => {
    const e = entries.get(name);
    if (!e) throw new BackupError('corrupt', `missing ${name}`);
    try {
      return await entryText(e, c);
    } catch {
      throw new BackupError('corrupt', `bad ${name}`);
    }
  };
  let manifest: Manifest;
  try {
    manifest = JSON.parse(await text('manifest.json')) as Manifest;
  } catch (e) {
    throw e instanceof BackupError ? e : new BackupError('corrupt', 'bad manifest.json');
  }
  if (!manifest || manifest.app !== 'terpbook') throw new BackupError('not_backup');
  if (manifest.pack > PACK_FORMAT || manifest.schema > SCHEMA_VERSION) throw new BackupError('newer_version');
  const dataEntry = entries.get('data.json');
  if (!dataEntry) throw new BackupError('corrupt', 'missing data.json');
  let dataJson: Uint8Array;
  try {
    dataJson = await entryBytes(dataEntry, c);
  } catch {
    throw new BackupError('corrupt', 'bad data.json');
  }

  const files: Record<string, Uint8Array> = {};
  for (const [path, meta] of Object.entries(manifest.files ?? {})) {
    try {
      assertAppPath(path);
    } catch {
      throw new BackupError('corrupt', 'path');
    }
    const e = entries.get(`files/${path}`);
    let bytes: Uint8Array | null = null;
    try {
      bytes = e ? await entryBytes(e, c) : null;
    } catch {
      bytes = null;
    }
    if (!bytes || bytes.length !== meta.size || (await c.sha256Hex(bytes)) !== meta.sha256) throw new BackupError('corrupt', 'file');
    files[path] = bytes;
  }
  return { manifest, dataJson, files };
}
