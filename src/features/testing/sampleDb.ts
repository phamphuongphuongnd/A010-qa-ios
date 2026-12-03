/**
 * Jest helper for the S3 features: a fresh in-memory database with the product.md §8 sample loaded through the real
 * engine, on the sample clock (Wed Dec 2, 2026 10:00 AM). Not a test file (kept out of __tests__).
 */
import { listAgencies } from '@/db/repos/agencies';
import { listInvoices, type InvoiceWithPaid } from '@/db/repos/invoices';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { engine } from '@/services/engine';
import type { ServiceDeps } from '@/services/ports';
import { loadSampleData } from '@/sample/load';
import { SAMPLE_TODAY } from '@/sample/sampleData';

export const TODAY = SAMPLE_TODAY;

export function sampleDeps(): ServiceDeps {
  const db = makeTestDb();
  const deps: ServiceDeps = { db, engine, today: () => TODAY, nowIso: () => '2026-12-02T15:00:00Z' };
  loadSampleData(deps);
  return deps;
}

export function agencyId(db: AppDb, name: string): number {
  return listAgencies(db, { includeArchived: true }).find((a) => a.name.startsWith(name))!.id;
}

/** The agency's invoices, oldest period first. */
export function invoicesOf(db: AppDb, name: string): InvoiceWithPaid[] {
  return listInvoices(db, { agencyId: agencyId(db, name) }).sort((a, b) => (a.periodStart < b.periodStart ? -1 : a.periodStart > b.periodStart ? 1 : a.id - b.id));
}
