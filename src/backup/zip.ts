/**
 * A plain zip (PKWARE APPNOTE: local headers, central directory, end record; no zip64, no encryption) written and read
 * here so the DEFLATE work can go to the native codec (./codec.ts). fflate's zipSync / unzipSync (what older app
 * versions use) read what this writes, and this reads what they wrote — tested both ways in src/backup/__tests__.
 * Entries are located through the central directory (sizes there, never in data descriptors).
 */
import { strFromU8, strToU8 } from 'fflate';

import { codec as currentCodec, type Codec } from './codec';

export interface ZipInput {
  name: string;
  /** Exactly one of text (written as UTF-8) / bytes. */
  text?: string;
  bytes?: Uint8Array;
  /** 0 = stored, 1–9 = deflated. */
  level: number;
}

export interface ZipEntry {
  name: string;
  /** 0 stored, 8 deflated. */
  method: number;
  crc: number;
  size: number;
  /** The entry's data as stored in the zip (compressed when method 8). */
  data: Uint8Array;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const DOS_DATE_1980_01_01 = (1 << 5) | 1;
const UTF8_NAME = 0x800;
const MAX32 = 0xffffffff;

const isAscii = (s: string) => {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 0x7e) return false;
  return true;
};

interface Prepared {
  name: Uint8Array;
  flags: number;
  method: number;
  crc: number;
  size: number;
  data: Uint8Array;
}

async function prepare(e: ZipInput, c: Codec): Promise<Prepared> {
  const name = strToU8(e.name);
  const flags = isAscii(e.name) ? 0 : UTF8_NAME;
  if (e.text != null) {
    if (e.level > 0) {
      const d = await c.deflateText(e.text, e.level);
      return { name, flags, method: 8, crc: d.crc, size: d.size, data: d.data };
    }
    const bytes = strToU8(e.text);
    return { name, flags, method: 0, crc: await c.crc32(bytes), size: bytes.length, data: bytes };
  }
  const bytes = e.bytes ?? new Uint8Array(0);
  const crc = await c.crc32(bytes);
  if (e.level > 0) return { name, flags, method: 8, crc, size: bytes.length, data: await c.deflate(bytes, e.level) };
  return { name, flags, method: 0, crc, size: bytes.length, data: bytes };
}

/** The zip of `entries`, in this order. */
export async function writeZip(entries: readonly ZipInput[], c: Codec = currentCodec()): Promise<Uint8Array> {
  const prepared: Prepared[] = [];
  for (const e of entries) prepared.push(await prepare(e, c));
  if (prepared.length > 0xffff) throw new Error('too many zip entries');

  let localSize = 0;
  let centralSize = 0;
  for (const p of prepared) {
    if (p.size > MAX32 || p.data.length > MAX32) throw new Error('zip entry too large');
    localSize += 30 + p.name.length + p.data.length;
    centralSize += 46 + p.name.length;
  }
  if (localSize + centralSize > MAX32) throw new Error('zip too large');
  const out = new Uint8Array(localSize + centralSize + 22);
  const v = new DataView(out.buffer);
  const offsets: number[] = [];
  let at = 0;
  for (const p of prepared) {
    offsets.push(at);
    v.setUint32(at, LOCAL, true);
    v.setUint16(at + 4, 20, true); // version needed
    v.setUint16(at + 6, p.flags, true);
    v.setUint16(at + 8, p.method, true);
    v.setUint16(at + 10, 0, true); // time
    v.setUint16(at + 12, DOS_DATE_1980_01_01, true);
    v.setUint32(at + 14, p.crc, true);
    v.setUint32(at + 18, p.data.length, true);
    v.setUint32(at + 22, p.size, true);
    v.setUint16(at + 26, p.name.length, true);
    v.setUint16(at + 28, 0, true); // extra
    out.set(p.name, at + 30);
    out.set(p.data, at + 30 + p.name.length);
    at += 30 + p.name.length + p.data.length;
  }
  const cd = at;
  prepared.forEach((p, i) => {
    v.setUint32(at, CENTRAL, true);
    v.setUint16(at + 4, 20, true); // made by (MS-DOS, 2.0)
    v.setUint16(at + 6, 20, true);
    v.setUint16(at + 8, p.flags, true);
    v.setUint16(at + 10, p.method, true);
    v.setUint16(at + 12, 0, true);
    v.setUint16(at + 14, DOS_DATE_1980_01_01, true);
    v.setUint32(at + 16, p.crc, true);
    v.setUint32(at + 20, p.data.length, true);
    v.setUint32(at + 24, p.size, true);
    v.setUint16(at + 28, p.name.length, true);
    // extra, comment, disk, internal / external attributes: 0
    v.setUint32(at + 42, offsets[i]!, true);
    out.set(p.name, at + 46);
    at += 46 + p.name.length;
  });
  v.setUint32(at, END, true);
  v.setUint16(at + 8, prepared.length, true);
  v.setUint16(at + 10, prepared.length, true);
  v.setUint32(at + 12, at - cd, true);
  v.setUint32(at + 16, cd, true);
  return out;
}

/** Every entry by name. Throws on anything that isn't a well-formed (non-zip64) zip. */
export function readZip(zip: Uint8Array): Map<string, ZipEntry> {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let end = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 0xffff); i--) {
    if (v.getUint32(i, true) === END) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('no zip end record');
  const count = v.getUint16(end + 10, true);
  const cdSize = v.getUint32(end + 12, true);
  let at = v.getUint32(end + 16, true);
  if (at === MAX32 || count === 0xffff || at + cdSize > end) throw new Error('bad central directory');

  const entries = new Map<string, ZipEntry>();
  for (let n = 0; n < count; n++) {
    if (at + 46 > end || v.getUint32(at, true) !== CENTRAL) throw new Error('bad central entry');
    const flags = v.getUint16(at + 8, true);
    const method = v.getUint16(at + 10, true);
    const crc = v.getUint32(at + 16, true);
    const csize = v.getUint32(at + 20, true);
    const size = v.getUint32(at + 24, true);
    const nameLen = v.getUint16(at + 28, true);
    const extraLen = v.getUint16(at + 30, true);
    const commentLen = v.getUint16(at + 32, true);
    const local = v.getUint32(at + 42, true);
    if (csize === MAX32 || size === MAX32 || local === MAX32) throw new Error('zip64');
    if (flags & 1) throw new Error('encrypted entry');
    const nameBytes = zip.subarray(at + 46, at + 46 + nameLen);
    const name = strFromU8(nameBytes, !(flags & UTF8_NAME));
    at += 46 + nameLen + extraLen + commentLen;

    if (local + 30 > zip.length || v.getUint32(local, true) !== LOCAL) throw new Error('bad local header');
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    if (start + csize > zip.length) throw new Error('entry past the end');
    entries.set(name, { name, method, crc, size, data: zip.subarray(start, start + csize) });
  }
  return entries;
}

/** The entry's bytes (inflated by the codec when deflated). */
export async function entryBytes(e: ZipEntry, c: Codec = currentCodec()): Promise<Uint8Array> {
  if (e.method === 0) {
    if (e.data.length !== e.size) throw new Error('stored size');
    return e.data;
  }
  if (e.method === 8) return c.inflate(e.data, e.size);
  throw new Error(`zip method ${e.method}`);
}

/** The entry as UTF-8 text. */
export async function entryText(e: ZipEntry, c: Codec = currentCodec()): Promise<string> {
  if (e.method === 8) return c.inflateText(e.data, e.size);
  return strFromU8(await entryBytes(e, c));
}
