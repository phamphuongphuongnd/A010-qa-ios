import { getTableName, sql } from 'drizzle-orm';

import { FILE_ROOTS } from '@/files/paths';

import { mapperOf, rawAll, rawInsertRow } from '../raw';

import type { FileStore } from '@/files/files';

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
  });
}
