import { mapperOf, marks, rawAll, rawGet, rawInsert, rawRun, rawUpdate, rawValue } from '../raw';
import { invoiceLines, invoices, type InvoiceKind, type InvoiceStoredStatus } from '../schema';
import type { AppDb, Invoice, InvoiceLine, NewInvoice, NewInvoiceLine, Patch } from '../types';

export interface InvoiceWithPaid extends Invoice {
  /** Sum of payments. */
  paidCents: number;
}

// Hand-written SQL (src/db/raw.ts): these run several times per job close and per screen.
const mapInvoice = mapperOf(invoices);
const mapLine = mapperOf(invoiceLines);
const withPaid = (r: Record<string, unknown>): InvoiceWithPaid => ({ ...mapInvoice(r), paidCents: Number(r.paid_cents ?? 0) });
const PAID = '(select coalesce(sum(p.amount_cents), 0) from payments p where p.invoice_id = invoices.id) as paid_cents';

export interface InvoiceFilter {
  agencyId?: number;
  kind?: InvoiceKind;
  statuses?: InvoiceStoredStatus[];
}

function where(f: InvoiceFilter): [string, unknown[]] {
  const c: string[] = [];
  const p: unknown[] = [];
  const add = (cond: string, ...values: unknown[]) => {
    c.push(cond);
    p.push(...values);
  };
  if (f.agencyId !== undefined) add('agency_id = ?', f.agencyId);
  if (f.kind) add('kind = ?', f.kind);
  if (f.statuses?.length) add(`status in (${marks(f.statuses.length)})`, ...f.statuses);
  return [c.length ? `where ${c.join(' and ')}` : '', p];
}

/** S-11: newest period first, each with its paid total (display status: `invoiceStatus` in src/services). */
export function listInvoices(db: AppDb, filter: InvoiceFilter = {}): InvoiceWithPaid[] {
  const [w, p] = where(filter);
  return rawAll(db, `select invoices.*, ${PAID} from invoices ${w} order by period_start desc, id desc`, p, withPaid);
}

export function getInvoice(db: AppDb, id: number): Invoice | null {
  return rawGet(db, 'select * from invoices where id = ?', [id], mapInvoice);
}

export function getInvoiceWithPaid(db: AppDb, id: number): InvoiceWithPaid | null {
  return rawGet(db, `select invoices.*, ${PAID} from invoices where id = ?`, [id], withPaid);
}

export function listInvoiceLines(db: AppDb, invoiceId: number): InvoiceLine[] {
  return rawAll(db, 'select * from invoice_lines where invoice_id = ? order by sort, id', [invoiceId], mapLine);
}

/** Invoices (any status) of one agency for a period start, oldest first. */
export function invoicesForPeriod(db: AppDb, agencyId: number, kind: InvoiceKind, periodStart: string): Invoice[] {
  return rawAll(db, 'select * from invoices where agency_id = ? and kind = ? and period_start = ? order by id', [agencyId, kind, periodStart], mapInvoice);
}

/** Draft invoices of one agency, oldest period first. */
export function draftInvoices(db: AppDb, agencyId: number, kind: InvoiceKind): Invoice[] {
  return rawAll(db, "select * from invoices where agency_id = ? and kind = ? and status = 'draft' order by period_start, id", [agencyId, kind], mapInvoice);
}

export function insertInvoice(db: AppDb, data: NewInvoice): number {
  return rawInsert(db, invoices, data);
}

export function updateInvoiceRow(db: AppDb, id: number, patch: Patch<NewInvoice>): void {
  rawUpdate(db, invoices, id, patch);
}

/** Lines + payments go with it (cascade); its jobs are detached (set null). */
export function deleteInvoiceRow(db: AppDb, id: number): void {
  rawRun(db, 'delete from invoices where id = ?', [id]);
}

/** One INSERT per line: the same statement every time (a multi-row INSERT is a new SQL text for every line count). */
export function replaceInvoiceLines(db: AppDb, invoiceId: number, lines: Omit<NewInvoiceLine, 'invoiceId'>[]): void {
  rawRun(db, 'delete from invoice_lines where invoice_id = ?', [invoiceId]);
  for (const l of lines) {
    rawInsert(db, invoiceLines, {
      invoiceId,
      jobId: l.jobId ?? null,
      group: l.group,
      description: l.description ?? null,
      minutes: l.minutes ?? null,
      rateCents: l.rateCents ?? null,
      milesTenths: l.milesTenths ?? null,
      expenseKind: l.expenseKind ?? null,
      amountCents: l.amountCents,
      tags: l.tags ?? [],
      note: l.note ?? null,
      sort: l.sort ?? 0,
    });
  }
}

/** S-12 "Line note" (≤ 200 chars; kept when a Draft's lines are rebuilt). */
export function setLineNote(db: AppDb, lineId: number, note: string | null): void {
  const clean = note?.trim() ? note.trim().slice(0, 200) : null;
  rawUpdate(db, invoiceLines, lineId, { note: clean });
}

export function paidCents(db: AppDb, invoiceId: number): number {
  return Number(rawValue(db, 'select coalesce(sum(amount_cents), 0) from payments where invoice_id = ?', [invoiceId]) ?? 0);
}

/** Display number: "LKS-101", "LKS-101-R1"; null while never finalized (and for a Reconciliation period). */
export function displayNumber(inv: Pick<Invoice, 'number' | 'revision'>): string | null {
  if (!inv.number) return null;
  return inv.revision > 0 ? `${inv.number}-R${inv.revision}` : inv.number;
}
