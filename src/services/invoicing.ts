/**
 * Invoices and Reconciliation periods (product.md §3.8–§3.9): which open invoice a closed job goes on, rebuilding a
 * Draft's lines from its jobs, Finalize (number), Mark as sent / submitted, Reopen (revision), payments, short-pay.
 * Every function runs in one transaction; pass `deps` whose `db` is a transaction to group several calls.
 */
import type { LocalDate, RateProfile } from '@/domain/types';

import { getRateProfile, setRateProfile } from '@/db/repos/agencies';
import {
  deleteInvoiceRow,
  displayNumber,
  draftInvoices,
  getInvoice,
  insertInvoice,
  invoicesForPeriod,
  listInvoiceLines,
  listInvoices,
  paidCents,
  replaceInvoiceLines,
  updateInvoiceRow,
} from '@/db/repos/invoices';
import { countJobsOnInvoice, jobBillingsOnInvoice } from '@/db/repos/jobs';
import { deletePaymentRow, getPayment, insertPayment } from '@/db/repos/payments';
import { rawRows } from '@/db/raw';
import type { InvoiceKind, PaymentMethod } from '@/db/schema';
import type { Agency, AppDb, Invoice, Job, NewInvoiceLine } from '@/db/types';

import { ServiceError } from './errors';
import type { ServiceDeps } from './ports';
import { dateOf } from './time';

/** Runs `fn` in one transaction (a savepoint when `deps.db` already is one). */
export function inTx<T>(deps: ServiceDeps, fn: (d: ServiceDeps) => T): T {
  return deps.db.transaction((tx) => fn({ ...deps, db: tx as unknown as AppDb }));
}

// ---------------- Display status ----------------

export type InvoiceDisplayStatus =
  | 'draft'
  | 'ready_to_send'
  | 'open'
  | 'ready_to_submit'
  | 'sent'
  | 'submitted'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'closed_short';

/** §3.9 status shown on S-11 / S-12 / S-15 for a given day. */
export function invoiceStatus(
  inv: Pick<Invoice, 'kind' | 'status' | 'periodEnd' | 'dueOn' | 'totalCents'>,
  paid: number,
  today: LocalDate,
): InvoiceDisplayStatus {
  const recon = inv.kind === 'reconciliation';
  switch (inv.status) {
    case 'closed_short':
      return 'closed_short';
    case 'draft':
      if (today > inv.periodEnd) return recon ? 'ready_to_submit' : 'ready_to_send';
      return recon ? 'open' : 'draft';
    case 'finalized':
      return 'ready_to_send';
    default:
      if (paid >= inv.totalCents) return 'paid';
      if (inv.dueOn && today > inv.dueOn) return 'overdue';
      if (paid > 0) return 'partially_paid';
      return recon ? 'submitted' : 'sent';
  }
}

/** S-11 summary strip: unpaid money on Sent / Submitted invoices, and the part of it that is overdue. */
export function outstandingSummary(db: AppDb, today: LocalDate): { outstandingCents: number; overdueCents: number } {
  let outstandingCents = 0;
  let overdueCents = 0;
  for (const inv of listInvoices(db, { statuses: ['sent', 'submitted'] })) {
    const left = Math.max(0, inv.totalCents - inv.paidCents);
    outstandingCents += left;
    if (left > 0 && inv.dueOn && today > inv.dueOn) overdueCents += left;
  }
  return { outstandingCents, overdueCents };
}

// ---------------- Lines ----------------

/**
 * Rebuilds an invoice's lines from its jobs' stored billing (jobs by booked start, each job's lines in engine order).
 * Line notes survive (matched by job + position). A job dated before the invoice's period gets `earlier_period`.
 * Callers only rebuild a Draft (Sent lines are frozen) — and the sample loader, to write history once.
 */
export function rebuildLines(db: AppDb, invoiceId: number): number {
  const inv = getInvoice(db, invoiceId);
  if (!inv) throw new ServiceError('not_found');
  const notes = new Map<string, string>();
  const seen = new Map<number, number>();
  for (const l of listInvoiceLines(db, invoiceId)) {
    if (l.jobId === null) continue;
    const n = seen.get(l.jobId) ?? 0;
    seen.set(l.jobId, n + 1);
    if (l.note) notes.set(`${l.jobId}:${n}`, l.note);
  }
  const lines: Omit<NewInvoiceLine, 'invoiceId'>[] = [];
  let sort = 0;
  for (const job of jobBillingsOnInvoice(db, invoiceId)) {
    if (!job.billing?.billable) continue;
    const earlier = dateOf(job.bookedStart) < inv.periodStart;
    job.billing.lines.forEach((l, i) => {
      lines.push({
        jobId: job.id,
        group: l.group,
        description: null,
        minutes: l.minutes ?? null,
        rateCents: l.rateCents ?? null,
        milesTenths: l.milesTenths ?? null,
        expenseKind: l.expenseKind ?? null,
        amountCents: l.amountCents,
        tags: earlier && !l.tags.includes('earlier_period') ? [...l.tags, 'earlier_period'] : l.tags,
        note: notes.get(`${job.id}:${i}`) ?? null,
        sort: sort++,
      });
    });
  }
  replaceInvoiceLines(db, invoiceId, lines);
  const total = lines.reduce((s, l) => s + l.amountCents, 0);
  updateInvoiceRow(db, invoiceId, { totalCents: total });
  return total;
}

// ---------------- Which invoice a job goes on ----------------

export interface Target {
  invoiceId: number;
  created: boolean;
  /** The job's own period was already finalized / sent: it went on a later open invoice. */
  earlierPeriod: boolean;
}

function createDraft(db: AppDb, agency: Agency, kind: InvoiceKind, period: { start: LocalDate; end: LocalDate }, rules: RateProfile): number {
  return insertInvoice(db, {
    agencyId: agency.id,
    kind,
    periodStart: period.start,
    periodEnd: period.end,
    status: 'draft',
    note: rules.billing.defaultNote || null,
    isSample: agency.isSample,
  });
}

/**
 * §3.8 — the open invoice (Reconciliation period for a Portal agency) a billable job goes on:
 * 1. `prefer` (the job's current Draft) when it is still a Draft of the job's own period — re-closing keeps it there;
 * 2. per job → a new Draft of its own;
 * 3. the Draft of the job's period (created when the period has no invoice yet);
 * 4. the period already finalized / sent: a period not over yet ("Finalize now" early) gets a new Draft of the same
 *    period; an earlier one → the agency's oldest Draft of a later period, else a Draft of today's period
 *    (lines tagged "From an earlier period").
 */
export function findTarget(deps: ServiceDeps, agency: Agency, rules: RateProfile, job: Job, prefer: Invoice | null): Target {
  const { db, engine } = deps;
  const kind: InvoiceKind = agency.isPortal ? 'reconciliation' : 'invoice';
  const cycle = rules.billing.cycle;
  const period = engine.periodFor(dateOf(job.bookedStart), cycle);
  if (prefer && prefer.status === 'draft' && prefer.kind === kind && prefer.agencyId === agency.id && prefer.periodStart === period.start) {
    return { invoiceId: prefer.id, created: false, earlierPeriod: false };
  }
  if (cycle.kind === 'per_job') return { invoiceId: createDraft(db, agency, kind, period, rules), created: true, earlierPeriod: false };

  const same = invoicesForPeriod(db, agency.id, kind, period.start);
  const draft = same.find((i) => i.status === 'draft');
  if (draft) return { invoiceId: draft.id, created: false, earlierPeriod: false };
  const current = engine.periodFor(deps.today(), cycle);
  if (same.length === 0 || current.start <= period.start) {
    return { invoiceId: createDraft(db, agency, kind, period, rules), created: true, earlierPeriod: false };
  }
  const later = draftInvoices(db, agency.id, kind).find((i) => i.periodStart > period.start);
  if (later) return { invoiceId: later.id, created: false, earlierPeriod: true };
  const currentDraft = invoicesForPeriod(db, agency.id, kind, current.start).find((i) => i.status === 'draft');
  if (currentDraft) return { invoiceId: currentDraft.id, created: false, earlierPeriod: true };
  return { invoiceId: createDraft(db, agency, kind, current, rules), created: true, earlierPeriod: true };
}

/** After a job left a Draft: rebuild it, and drop it when nothing is left on it (never numbered, no payment). */
export function afterJobLeft(db: AppDb, invoiceId: number): void {
  const inv = getInvoice(db, invoiceId);
  if (!inv || inv.status !== 'draft') return;
  rebuildLines(db, invoiceId);
  const left = countJobsOnInvoice(db, invoiceId);
  if (left === 0 && inv.number === null && paidCents(db, invoiceId) === 0) deleteInvoiceRow(db, invoiceId);
}

// ---------------- Finalize / send / submit / reopen ----------------

function mustGet(db: AppDb, id: number): Invoice {
  const inv = getInvoice(db, id);
  if (!inv) throw new ServiceError('not_found');
  return inv;
}

/**
 * S-12/S-13 Finalize: gives the Draft its number (prefix + the agency's next number, which then goes up by one) and
 * freezes its lines. A reopened invoice keeps its number. Returns the display number ("LKS-101", "LKS-101-R1").
 */
export function finalizeInvoice(deps: ServiceDeps, id: number): string {
  return inTx(deps, ({ db }) => {
    const inv = mustGet(db, id);
    if (inv.kind !== 'invoice') throw new ServiceError('invoice_wrong_kind');
    if (inv.status !== 'draft') throw new ServiceError('invoice_not_draft');
    rebuildLines(db, id);
    if (listInvoiceLines(db, id).length === 0) throw new ServiceError('invoice_empty');
    let number = inv.number;
    if (!number) {
      const rules = getRateProfile(db, inv.agencyId);
      number = `${rules.billing.prefix}${rules.billing.nextNumber}`;
      setRateProfile(db, inv.agencyId, { ...rules, billing: { ...rules.billing, nextNumber: rules.billing.nextNumber + 1 } });
    }
    updateInvoiceRow(db, id, { number, status: 'finalized' });
    return displayNumber({ number, revision: inv.revision })!;
  });
}

/** S-13 "Mark as sent": Issue date (default today) → Due date = Issue + Net X (or the agency's pay schedule). A Draft is finalized first. Also edits the date of a sent one. */
export function markInvoiceSent(deps: ServiceDeps, id: number, issuedOn: LocalDate = deps.today()): void {
  inTx(deps, (d) => {
    let inv = mustGet(d.db, id);
    if (inv.kind !== 'invoice') throw new ServiceError('invoice_wrong_kind');
    if (inv.status === 'draft') {
      finalizeInvoice(d, id);
      inv = mustGet(d.db, id);
    }
    if (inv.status !== 'finalized' && inv.status !== 'sent') throw new ServiceError('invoice_not_draft');
    const rules = getRateProfile(d.db, inv.agencyId);
    updateInvoiceRow(d.db, id, { status: 'sent', issuedOn, dueOn: d.engine.dueDate(issuedOn, rules.billing.netDays, rules.billing.paySchedule) });
  });
}

/** S-15 "Mark as submitted" (Portal): date + optional portal reference; Due date = submitted + Net X (or the pay schedule). */
export function markReconSubmitted(deps: ServiceDeps, id: number, opts: { submittedOn?: LocalDate; portalRef?: string | null } = {}): void {
  inTx(deps, ({ db, engine, today }) => {
    const inv = mustGet(db, id);
    if (inv.kind !== 'reconciliation') throw new ServiceError('invoice_wrong_kind');
    if (inv.status !== 'draft' && inv.status !== 'submitted') throw new ServiceError('invoice_not_draft');
    if (inv.status === 'draft' && countJobsOnInvoice(db, id) === 0) throw new ServiceError('invoice_empty');
    if (inv.status === 'draft') rebuildLines(db, id);
    const submittedOn = opts.submittedOn ?? today();
    const rules = getRateProfile(db, inv.agencyId);
    updateInvoiceRow(db, id, {
      status: 'submitted',
      submittedOn,
      dueOn: engine.dueDate(submittedOn, rules.billing.netDays, rules.billing.paySchedule),
      portalRef: opts.portalRef === undefined ? inv.portalRef : opts.portalRef?.trim() || null,
    });
  });
}

/**
 * S-12 / S-15 "Reopen": back to Draft with the same number; a Sent invoice / Submitted period gets the next revision
 * ("-R1"). Payments stay. Its jobs can be edited again. Returns the old PDF path for the caller to delete.
 */
export function reopenInvoice(deps: ServiceDeps, id: number): { oldPdfPath: string | null } {
  return inTx(deps, ({ db }) => {
    const inv = mustGet(db, id);
    if (inv.status !== 'finalized' && inv.status !== 'sent' && inv.status !== 'submitted') throw new ServiceError('invoice_cannot_reopen');
    const revision = inv.status === 'finalized' ? inv.revision : inv.revision + 1;
    updateInvoiceRow(db, id, { status: 'draft', revision, pdfPath: null });
    rebuildLines(db, id);
    return { oldPdfPath: inv.pdfPath };
  });
}

// ---------------- Payments ----------------

export interface PaymentResult {
  paidCents: number;
  outstandingCents: number;
  /** Paid more than the total (S-14 warns before saving; the save itself is allowed). */
  overpaidCents: number;
}

function balance(db: AppDb, inv: Invoice): PaymentResult {
  const paid = paidCents(db, inv.id);
  return { paidCents: paid, outstandingCents: Math.max(0, inv.totalCents - paid), overpaidCents: Math.max(0, paid - inv.totalCents) };
}

export function invoiceBalance(db: AppDb, id: number): PaymentResult {
  return balance(db, mustGet(db, id));
}

/** S-14 Record payment — on a Sent invoice / Submitted period. */
export function recordPayment(
  deps: ServiceDeps,
  id: number,
  p: { amountCents: number; receivedOn?: LocalDate; method: PaymentMethod; reference?: string | null },
): PaymentResult {
  return inTx(deps, ({ db, today }) => {
    const inv = mustGet(db, id);
    if (inv.status !== 'sent' && inv.status !== 'submitted') throw new ServiceError('invoice_not_sent');
    if (!Number.isInteger(p.amountCents) || p.amountCents <= 0) throw new ServiceError('bad_amount');
    insertPayment(db, {
      invoiceId: id,
      amountCents: p.amountCents,
      receivedOn: p.receivedOn ?? today(),
      method: p.method,
      reference: p.reference?.trim() || null,
    });
    return balance(db, inv);
  });
}

export function deletePayment(deps: ServiceDeps, paymentId: number): void {
  inTx(deps, ({ db }) => {
    const p = getPayment(db, paymentId);
    if (!p) return;
    deletePaymentRow(db, paymentId);
    const inv = mustGet(db, p.invoiceId);
    if (inv.status === 'closed_short') updateInvoiceRow(db, inv.id, { closedShortCents: balance(db, inv).outstandingCents });
  });
}

/** S-12 / S-15 "Close as short-paid": records the unpaid part; stays in reports as short-paid. */
export function closeAsShortPaid(deps: ServiceDeps, id: number): { closedShortCents: number } {
  return inTx(deps, ({ db }) => {
    const inv = mustGet(db, id);
    if (inv.status !== 'sent' && inv.status !== 'submitted') throw new ServiceError('invoice_not_sent');
    const { outstandingCents } = balance(db, inv);
    if (outstandingCents <= 0) throw new ServiceError('invoice_not_short');
    updateInvoiceRow(db, id, { status: 'closed_short', closedShortCents: outstandingCents });
    return { closedShortCents: outstandingCents };
  });
}

/** S-12 "Invoice note" / explanation / PDF path — fields that never change the money. */
export function updateInvoiceText(
  deps: ServiceDeps,
  id: number,
  patch: { note?: string | null; explanation?: string | null; includeExplanation?: boolean; pdfPath?: string | null },
): void {
  inTx(deps, ({ db }) => {
    mustGet(db, id);
    updateInvoiceRow(db, id, patch);
  });
}

/** Ids of the agency's Draft invoices / periods (Recalculate prompt). */
export function draftInvoiceIds(db: AppDb, agencyId: number): number[] {
  return rawRows<{ id: number }>(db, "select id from invoices where agency_id = ? and status = 'draft'", [agencyId]).map((r) => r.id);
}

/** Ids of the closed jobs of an agency sitting on its Draft invoices ("Recalculate jobs on open invoices?" shows when > 0). */
export function jobIdsOnDraftInvoices(db: AppDb, agencyId: number): number[] {
  return rawRows<{ id: number }>(
    db,
    "select j.id from jobs j join invoices i on i.id = j.invoice_id where i.agency_id = ? and i.status = 'draft' order by j.id",
    [agencyId],
  ).map((r) => r.id);
}
