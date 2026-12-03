import { getTableColumns, getTableName, sql } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';

import { FILE_ROOTS } from '@/files/paths';

import { BOOL, JSON_, OTHER, columnKinds, mapperOf, rawAll, rawGetAsync, rawRows, rawInsertRow, rawRowsAsync, rawRun, rawRunAsync } from '../raw';

import type { FileStore } from '@/files/files';

import { parseRateProfile } from '../rules';

import {
  agencies,
  ceuEntries,
  expenses,
  holidays,
  invoiceLines,
  invoices,
  jobs,
  payments,
  rateProfiles,
  settings,
  w2Sources,
} from '../schema';
import type { AppDb } from '../types';

/** Tables in insert order (parents first). Keys are the SQL table names (= `useLive` table names). */
export const TABLES = {
  agencies,
  rate_profiles: rateProfiles,
  w2_sources: w2Sources,
  invoices,
  jobs,
  expenses,
  invoice_lines: invoiceLines,
  payments,
  ceu_entries: ceuEntries,
  holidays,
  settings,
} as const;
export type TableName = keyof typeof TABLES;
export const TABLE_NAMES = Object.keys(TABLES) as TableName[];

/** Every row of every table — the body of a backup file (S-22; packing / encryption is the backup service's). */
export type DataDump = { [K in TableName]: (typeof TABLES)[K]['$inferSelect'][] };

/** Every row of one table, as the query builder returns them (raw SQL: the builder took ~3 s for 3 years on a Galaxy A13). */
export function dumpTable<K extends TableName>(db: AppDb, name: K): DataDump[K] {
  const table = TABLES[name];
  return rawAll(db, `select * from "${getTableName(table)}"`, [], mapperOf(table)) as DataDump[K];
}

export function dumpAll(db: AppDb): DataDump {
  const out = {} as Record<TableName, unknown[]>;
  for (const name of TABLE_NAMES) out[name] = dumpTable(db, name);
  return out as DataDump;
}

/** S-24 "Delete all data": every row and every invoice PDF; ids restart. */
export function deleteAllData(db: AppDb, files: FileStore): void {
  db.transaction((tx) => {
    for (const name of [...TABLE_NAMES].reverse()) tx.delete(TABLES[name]).run();
    tx.run(sql`delete from sqlite_sequence`);
  });
  for (const root of FILE_ROOTS) files.deleteDir(root);
}

/** S-22 Restore "Replace": one transaction — a bad file leaves the old data untouched. PDFs are the caller's. */
export function replaceAllData(db: AppDb, dump: DataDump): void {
  db.transaction((tx) => {
    for (const name of [...TABLE_NAMES].reverse()) tx.delete(TABLES[name]).run();
    tx.run(sql`delete from sqlite_sequence`);
    for (const name of TABLE_NAMES) {
      // One single-row INSERT text per table (the phone reuses its prepared statement); the query builder's 50-row
      // INSERTs took 6.5 s for a 3-year backup on the dev machine (qa/perf).
      for (const row of dump[name] ?? []) rawInsertRow(tx as unknown as AppDb, TABLES[name], row as never);
    }
    checkRateProfiles(rawRows<RulesRow>(tx as unknown as AppDb, 'select id, rules from rate_profiles'), (id, json) =>
      rawRun(tx as unknown as AppDb, 'update rate_profiles set rules = ? where id = ?', [json, id]),
    );
  });
}

type RulesRow = { id: number; rules: string };

/**
 * A restore is the one write of `rate_profiles.rules` that does not come through `parseRateProfile`: every restored
 * profile gets the full zod check here, inside the restore's transaction (invalid → throws → rollback), and is stored
 * as the parsed shape — reads trust it (../rulesRead.ts, perf3).
 */
function checkRateProfiles(rows: RulesRow[], store: (id: number, json: string) => void): void {
  for (const r of rows) {
    const text = String(r.rules);
    const json = JSON.stringify(parseRateProfile(JSON.parse(text)));
    if (json !== text) store(Number(r.id), json);
  }
}

// ---------------------------------------------------------------------------
// Backup body as JSON text, built and restored by SQLite (perf2)
// ---------------------------------------------------------------------------

type SettingRow = { key: string; value: string };

const sqlString = (s: string) => `'${s.replace(/'/g, "''")}'`;
/** JSON path of a property (keys are plain identifiers; quoted anyway). */
const jsonPath = (key: string) => sqlString(`$."${key}"`);

/**
 * SQL that renders one row like `JSON.stringify(mapperOf(table)(row))`: same keys in the same order, booleans as
 * true / false (Number(v) === 1, like Drizzle), JSON columns embedded as JSON, null as null. null when the table has a
 * column type this can't render.
 */
function rowJsonSql(table: (typeof TABLES)[TableName]): string | null {
  const cols = columnKinds(table);
  if (cols.some((c) => c.kind === OTHER)) return null;
  const args = cols.map((c) => {
    const col = `"${c.name}"`;
    const value =
      c.kind === BOOL ? `json(case when ${col} is null then 'null' when ${col} = 1 then 'true' else 'false' end)` : c.kind === JSON_ ? `json(${col})` : col;
    return `${sqlString(c.key)}, ${value}`;
  });
  return `json_object(${args.join(', ')})`;
}

export interface DumpJsonOptions {
  /** Settings rows left out (this phone's own): keys starting with `prefix`, and `keys`. */
  skipSettings: { prefix: string; keys: readonly string[] };
}

/**
 * The backup's data.json: `JSON.stringify` of `dumpAll` with settings filtered — same keys, order and values — built
 * by SQLite in ONE statement (a consistent snapshot; on the phone off the JS thread). The JS dump + stringify of a
 * 3-year database blocked the A13's JS thread for seconds. Also returns every table's row count (same snapshot).
 */
export async function dumpJson(db: AppDb, opts: DumpJsonOptions): Promise<{ json: string; counts: Record<TableName, number> }>;
/** `bytes`: the UTF-8 bytes (a BLOB): a 5 MB text never crosses into JS (a 180–280 ms block on the A13). */
export async function dumpJson(db: AppDb, opts: DumpJsonOptions, as: 'bytes'): Promise<{ json: Uint8Array; counts: Record<TableName, number> }>;
export async function dumpJson(db: AppDb, opts: DumpJsonOptions, as: 'text' | 'bytes' = 'text'): Promise<{ json: string | Uint8Array; counts: Record<TableName, number> }> {
  const { prefix, keys } = opts.skipSettings;
  const settingsWhere = ` where substr("key", 1, ${prefix.length}) <> ?${keys.length ? ` and "key" not in (${keys.map(() => '?').join(', ')})` : ''}`;
  const settingsParams = [prefix, ...keys];
  const parts: string[] = [];
  const counts: string[] = [];
  for (const name of TABLE_NAMES) {
    const table = TABLES[name];
    const row = rowJsonSql(table);
    if (!row) throw new Error(`dumpJson: ${name} has a column SQLite can't render`);
    const from = `"${getTableName(table)}"${name === 'settings' ? settingsWhere : ''}`;
    const head = `${parts.length ? ',' : '{'}${JSON.stringify(name)}:[`;
    parts.push(`${sqlString(head)} || coalesce((select group_concat(${row}, ',' order by rowid) from ${from}), '') || ']'`);
    counts.push(`(select count(*) from ${from}) as ${sqlString(name)}`);
  }
  // Parameters bind in text order: the settings filter appears once in the json part, once in the counts.
  const r = await rawGetAsync<Record<string, unknown>>(
    db,
    `select ${as === 'bytes' ? 'cast(' : ''}${parts.join(' || ')} || '}'${as === 'bytes' ? ' as blob)' : ''} as "json", ${counts.join(', ')}`,
    [...settingsParams, ...settingsParams],
  );
  if (!r || (as === 'bytes' ? !(r.json instanceof Uint8Array) : typeof r.json !== 'string')) throw new Error('dumpJson: no result');
  const out = {} as Record<TableName, number>;
  for (const name of TABLE_NAMES) out[name] = Number(r[name] ?? 0);
  return { json: r.json as string | Uint8Array, counts: out };
}

/**
 * Checks a backup's data.json (an object whose agencies and jobs are arrays) and counts its rows — by SQLite, off
 * the JS thread on the phone (no JSON.parse of megabytes in JS). null when it isn't such JSON.
 */
export async function countDataJson(db: AppDb, json: string | Uint8Array): Promise<{ agencies: number; jobs: number; invoices: number } | null> {
  // cast: UTF-8 bytes are JSON text here (a BLOB would be read as JSONB). perf3: one statement — SQLite keeps the parsed
  // JSON for the other functions of the row (two statements parsed the megabytes twice: 73–91 → 45–53 ms in jest).
  // Not JSON: json_valid = 0, or json_type throws "malformed JSON" first.
  let r: Record<string, unknown> | undefined;
  try {
    r = await rawGetAsync<Record<string, unknown>>(
      db,
      `with d(j) as (select cast(? as text))
       select json_valid(j) as ok, json_type(j) as top, json_type(j, '$.agencies') as a, json_type(j, '$.jobs') as j,
         json_array_length(j, '$.agencies') as na, json_array_length(j, '$.jobs') as nj,
         case when json_type(j, '$.invoices') = 'array' then json_array_length(j, '$.invoices') else 0 end as ni
       from d`,
      [json],
    );
  } catch {
    return null;
  }
  if (!r || Number(r.ok) !== 1) return null;
  if (!r || r.top !== 'object' || r.a !== 'array' || r.j !== 'array') return null;
  return { agencies: Number(r.na ?? 0), jobs: Number(r.nj ?? 0), invoices: Number(r.ni ?? 0) };
}

/**
 * S-22 Restore "Replace" from data.json text: one transaction, the rows inserted by SQLite from the JSON (multi-row
 * INSERT … SELECT over json_each — on the phone off the JS thread; row-by-row from JS took ~9 s for 3 years on a
 * Galaxy A13). Same rows as `replaceAllData(db, JSON.parse(json))`: same columns (a property missing from every row
 * takes its SQL default; tables whose rows differ take the row-by-row path), JSON columns stored as JSON text,
 * booleans 0 / 1. `settingsOf` gets the file's settings rows and returns the rows to write (this phone's own kept).
 * Any failure rolls everything back. The caller keeps screens from querying meanwhile (a sync query on the same
 * connection waits for the running statement).
 */
/** Temp table of a restore: every row's JSONB by table name and position. */
const RESTORE_ROWS = 'restore_rows';

export async function replaceAllDataJson(db: AppDb, json: string | Uint8Array, settingsOf: (fromFile: SettingRow[]) => SettingRow[]): Promise<void> {
  // perf3: foreign keys off for the replace (a pragma outside a transaction): every table is emptied, so the deletes
  // take SQLite's truncate shortcut instead of row by row with a child lookup each; the restored rows are checked with
  // foreign_key_check before the commit (a violation throws → rollback, as the enforced keys did). On again after.
  rawRun(db, 'pragma foreign_keys = off');
  try {
    await replaceInTransaction(db, json, settingsOf);
  } finally {
    rawRun(db, 'pragma foreign_keys = on');
  }
}

async function replaceInTransaction(db: AppDb, json: string | Uint8Array, settingsOf: (fromFile: SettingRow[]) => SettingRow[]): Promise<void> {
  rawRun(db, 'begin immediate');
  try {
    for (const name of [...TABLE_NAMES].reverse()) await rawRunAsync(db, `delete from "${getTableName(TABLES[name])}"`);
    await rawRunAsync(db, 'delete from sqlite_sequence');
    await rawRunAsync(db, `create temp table if not exists ${RESTORE_ROWS} (t text not null, i integer not null, v blob not null)`);
    await rawRunAsync(db, `delete from temp.${RESTORE_ROWS}`);
    // One parse of the whole text: every row's JSON object, by table and position.
    await rawRunAsync(
      db,
      `insert into temp.${RESTORE_ROWS} (t, i, v) select p.key, e.key, jsonb(e.value) from json_each(cast(? as text)) p, json_each(p.value) e where p.type = 'array'`,
      [json],
    );
    for (const name of TABLE_NAMES) {
      if (name === 'settings') {
        const fromFile = await rawRowsAsync<SettingRow>(
          db,
          `select json_extract(v, '$.key') as "key", json_extract(v, '$.value') as "value" from temp.${RESTORE_ROWS} where t = 'settings' order by i`,
        );
        for (const row of settingsOf(fromFile)) rawInsertRow(db, TABLES.settings, row);
      } else await insertFromRows(db, name);
    }
    await rawRunAsync(db, `delete from temp.${RESTORE_ROWS}`);
    const rows = await rawRowsAsync<RulesRow>(db, 'select id, rules from rate_profiles');
    checkRateProfiles(rows, (id, json) => rawRun(db, 'update rate_profiles set rules = ? where id = ?', [json, id]));
    const broken = await rawGetAsync<{ table: string }>(db, 'select "table" from pragma_foreign_key_check limit 1');
    if (broken) throw new Error(`FOREIGN KEY constraint failed: ${broken.table}`);
    rawRun(db, 'commit');
  } catch (e) {
    try {
      rawRun(db, 'rollback');
    } catch {
      // SQLite already rolled back.
    }
    throw e;
  }
}

async function insertFromRows(db: AppDb, name: TableName): Promise<void> {
  const table = TABLES[name];
  const cols = columnKinds(table);
  const meta = getTableColumns(table) as Record<string, SQLiteColumn>;
  const n = Number((await rawGetAsync<{ n: number }>(db, `select count(*) as n from temp.${RESTORE_ROWS} where t = ?`, [name]))?.n ?? 0);
  if (!n) return;
  // perf3: the columns come from the FIRST row's properties; a full check (one json_type per column per row, ~70 of the
  // 350 ms jest restore of 3 years) only where a row without the property would silently differ from replaceAllData:
  // - a column the first row lacks (no row may have it: else the rows differ);
  // - a nullable column with a default (bulk would store NULL where replaceAllData stores the default).
  // A NOT NULL column missing from some row makes the bulk insert fail (constraint) → row-by-row, as before; a
  // nullable column without default is NULL either way.
  const firstKeys = new Set(
    (
      await rawRowsAsync<{ k: string }>(db, `select e.key as k from json_each((select v from temp.${RESTORE_ROWS} where t = ? order by i limit 1)) e`, [name])
    ).map((r) => String(r.k)),
  );
  const present = cols.filter((c) => firstKeys.has(c.key));
  const check = cols.filter((c) => !firstKeys.has(c.key) || (!meta[c.key]!.notNull && meta[c.key]!.hasDefault));
  let uniform = !cols.some((c) => c.kind === OTHER) && present.length > 0;
  if (uniform && check.length) {
    const has = await rawGetAsync<Record<string, unknown>>(
      db,
      `select ${check.map((c, i) => `coalesce(sum(json_type(v, ${jsonPath(c.key)}) is not null), 0) as c${i}`).join(', ')} from temp.${RESTORE_ROWS} where t = ?`,
      [name],
    );
    uniform = check.every((c, i) => Number(has?.[`c${i}`] ?? 0) === (firstKeys.has(c.key) ? n : 0));
  }
  if (uniform) {
    const exprs = present.map((c) => (c.kind === JSON_ ? `nullif(v -> ${jsonPath(c.key)}, 'null')` : `json_extract(v, ${jsonPath(c.key)})`));
    try {
      await rawRunAsync(
        db,
        `insert into "${getTableName(table)}" (${present.map((c) => `"${c.name}"`).join(', ')}) select ${exprs.join(', ')} from temp.${RESTORE_ROWS} where t = ? order by i`,
        [name],
      );
      return;
    } catch (e) {
      // Only a constraint (a row without a NOT NULL property, or a bad row): that statement alone was undone, the
      // transaction goes on row by row — which throws again for a really bad row. Anything else: give up.
      if (!/constraint failed/i.test(String((e as Error)?.message ?? e))) throw e;
    }
  }
  // Rare (rows with different properties): row by row, like replaceAllData.
  const rows = await rawRowsAsync<{ v: string }>(db, `select json(v) as v from temp.${RESTORE_ROWS} where t = ? order by i`, [name]);
  for (const r of rows) rawInsertRow(db, table, JSON.parse(r.v));
}
