import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';

import { invoiceLines, invoices, payments, type InvoiceKind, type InvoiceStoredStatus } from '../schema';
import type { AppDb, Invoice, InvoiceLine, NewInvoice, NewInvoiceLine, Patch } from '../types';

export interface InvoiceWithPaid extends Invoice {
  /** Sum of payments. */
  paidCents: number;
}

const paidSql = sql<number>`(select coalesce(sum(p."amount_cents"), 0) from "payments" p where p."invoice_id" = "invoices"."id")`;

export interface InvoiceFilter {
  agencyId?: number;
  kind?: InvoiceKind;
  statuses?: InvoiceStoredStatus[];
}

function where(f: InvoiceFilter): SQL | undefined {
  const c: SQL[] = [];
  if (f.agencyId !== undefined) c.push(eq(invoices.agencyId, f.agencyId));
  if (f.kind) c.push(eq(invoices.kind, f.kind));
  if (f.statuses?.length) c.push(inArray(invoices.status, f.statuses));
  return c.length ? and(...c) : undefined;
}

/** S-11: newest period first, each with its paid total (display status: `invoiceStatus` in src/services). */
export function listInvoices(db: AppDb, filter: InvoiceFilter = {}): InvoiceWithPaid[] {
  return db
    .select({ inv: invoices, paid: paidSql })
    .from(invoices)
    .where(where(filter))
    .orderBy(desc(invoices.periodStart), desc(invoices.id))
    .all()
    .map((r) => ({ ...r.inv, paidCents: Number(r.paid) }));
}

export function getInvoice(db: AppDb, id: number): Invoice | null {
  return db.select().from(invoices).where(eq(invoices.id, id)).get() ?? null;
}

export function getInvoiceWithPaid(db: AppDb, id: number): InvoiceWithPaid | null {
  const r = db.select({ inv: invoices, paid: paidSql }).from(invoices).where(eq(invoices.id, id)).get();
  return r ? { ...r.inv, paidCents: Number(r.paid) } : null;
}

export function listInvoiceLines(db: AppDb, invoiceId: number): InvoiceLine[] {
  return db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, invoiceId)).orderBy(asc(invoiceLines.sort), asc(invoiceLines.id)).all();
}

/** Invoices (any status) of one agency for a period start, oldest first. */
export function invoicesForPeriod(db: AppDb, agencyId: number, kind: InvoiceKind, periodStart: string): Invoice[] {
  return db
    .select()
    .from(invoices)
    .where(and(eq(invoices.agencyId, agencyId), eq(invoices.kind, kind), eq(invoices.periodStart, periodStart)))
    .orderBy(asc(invoices.id))
    .all();
}

/** Draft invoices of one agency, oldest period first. */
export function draftInvoices(db: AppDb, agencyId: number, kind: InvoiceKind): Invoice[] {
  return db
    .select()
    .from(invoices)
    .where(and(eq(invoices.agencyId, agencyId), eq(invoices.kind, kind), eq(invoices.status, 'draft')))
    .orderBy(asc(invoices.periodStart), asc(invoices.id))
    .all();
}

export function insertInvoice(db: AppDb, data: NewInvoice): number {
  return db.insert(invoices).values(data).returning({ id: invoices.id }).get().id;
}

export function updateInvoiceRow(db: AppDb, id: number, patch: Patch<NewInvoice>): void {
  db.update(invoices).set(patch).where(eq(invoices.id, id)).run();
}

/** Lines + payments go with it (cascade); its jobs are detached (set null). */
export function deleteInvoiceRow(db: AppDb, id: number): void {
  db.delete(invoices).where(eq(invoices.id, id)).run();
}

export function replaceInvoiceLines(db: AppDb, invoiceId: number, lines: Omit<NewInvoiceLine, 'invoiceId'>[]): void {
  db.delete(invoiceLines).where(eq(invoiceLines.invoiceId, invoiceId)).run();
  if (lines.length) db.insert(invoiceLines).values(lines.map((l) => ({ ...l, invoiceId }))).run();
}

/** S-12 "Line note" (≤ 200 chars; kept when a Draft's lines are rebuilt). */
export function setLineNote(db: AppDb, lineId: number, note: string | null): void {
  const clean = note?.trim() ? note.trim().slice(0, 200) : null;
  db.update(invoiceLines).set({ note: clean }).where(eq(invoiceLines.id, lineId)).run();
}

export function paidCents(db: AppDb, invoiceId: number): number {
  const r = db.select({ n: sql<number>`coalesce(sum(${payments.amountCents}), 0)` }).from(payments).where(eq(payments.invoiceId, invoiceId)).get();
  return Number(r?.n ?? 0);
}

/** Display number: "LKS-101", "LKS-101-R1"; null while never finalized (and for a Reconciliation period). */
export function displayNumber(inv: Pick<Invoice, 'number' | 'revision'>): string | null {
  if (!inv.number) return null;
  return inv.revision > 0 ? `${inv.number}-R${inv.revision}` : inv.number;
}
