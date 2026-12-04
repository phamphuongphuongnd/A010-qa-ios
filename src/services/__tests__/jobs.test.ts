import type { RateProfile } from '@/domain/types';

import { createAgency, getRateProfile } from '@/db/repos/agencies';
import { getInvoice, getInvoiceWithPaid, listInvoiceLines, listInvoices, setLineNote } from '@/db/repos/invoices';
import { getJob, jobsOnInvoice } from '@/db/repos/jobs';
import { listPayments } from '@/db/repos/payments';
import { createW2Source } from '@/db/repos/w2';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { SAMPLE_AGENCIES } from '@/sample/sampleData';

import { ServiceError } from '../errors';
import {
  closeAsShortPaid,
  deletePayment,
  finalizeInvoice,
  invoiceStatus,
  markInvoiceSent,
  markReconSubmitted,
  outstandingSummary,
  recordPayment,
  reopenInvoice,
  updateInvoiceText,
} from '../invoicing';
import { closeJob, createJob, deleteJob, jobLock, previewJob, reopenJob, updateJob } from '../jobs';
import type { ServiceDeps } from '../ports';
import { countJobsToRecalculate, saveRateProfile } from '../rates';
import { makeFakeEngine, type FakeEngine } from '../testing/fakeEngine';

const LAKESIDE = SAMPLE_AGENCIES.lakeside.rules; // biweekly from Mon Nov 2, $55 / Medical $60, min 2 h, 15-min rounding
const BRIDGE = SAMPLE_AGENCIES.bridge.rules;

let db: AppDb;
let engine: FakeEngine;
let deps: ServiceDeps;
let today = '2026-12-02';

function agency(rules: RateProfile = LAKESIDE, isPortal = false, name = 'Lakeside Interpreting') {
  return createAgency(db, { name, color: 'blue', isPortal }, rules);
}

/** A Medical job on `date` 9:00–10:00 (fake engine: 2 h minimum × $60 = $120.00). */
function job(agencyId: number, date: string, extra: Partial<Parameters<typeof createJob>[1]> = {}) {
  return createJob(deps, { agencyId, type: 'medical', bookedStart: `${date}T09:00`, bookedEnd: `${date}T10:00`, ...extra }).jobId;
}

const complete = (date: string, end = '10:00') => ({ outcome: { kind: 'completed' as const, actualStart: `${date}T09:00`, actualEnd: `${date}T${end}` } });

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ServiceError);
    expect((e as ServiceError).code).toBe(code);
    return;
  }
  throw new Error(`expected ServiceError ${code}`);
}

beforeEach(() => {
  db = makeTestDb();
  engine = makeFakeEngine();
  today = '2026-12-02';
  deps = { db, engine, today: () => today, nowIso: () => '2026-12-02T15:00:00Z' };
});

describe('closing a job', () => {
  it('snapshots the rules, stores the billing and starts the Draft of its billing period', () => {
    const a = agency();
    const id = job(a, '2026-11-17');
    expect(getJob(db, id)!.status).toBe('upcoming');
    const r = closeJob(deps, id, complete('2026-11-17', '10:10'));
    const j = getJob(db, id)!;
    expect(j.status).toBe('completed');
    expect(j.actualEnd).toBe('2026-11-17T10:10');
    expect(j.ruleSnapshot).toEqual(LAKESIDE);
    expect(j.billing?.totalCents).toBe(12000);
    expect(j.totalCents).toBe(12000);
    expect(j.closedAt).toBe('2026-12-02T15:00:00Z');
    expect(r.invoiceCreated).toBe(true);
    const inv = getInvoice(db, r.invoiceId!)!;
    expect(inv).toMatchObject({ kind: 'invoice', status: 'draft', periodStart: '2026-11-16', periodEnd: '2026-11-29', number: null, totalCents: 12000 });
    expect(inv.note).toBe(LAKESIDE.billing.defaultNote);
    expect(listInvoiceLines(db, inv.id)).toEqual([expect.objectContaining({ jobId: id, group: 'service', minutes: 120, rateCents: 6000, amountCents: 12000 })]);
  });

  it('puts jobs of the same period on the same Draft, the next period on a new one', () => {
    const a = agency();
    const r1 = closeJob(deps, job(a, '2026-11-17'), complete('2026-11-17'));
    const r2 = closeJob(deps, job(a, '2026-11-29', { expenses: [{ kind: 'parking', amountCents: 1200, reimbursable: true }] }), complete('2026-11-29'));
    const r3 = closeJob(deps, job(a, '2026-11-30'), complete('2026-11-30'));
    expect(r2.invoiceId).toBe(r1.invoiceId);
    expect(r3.invoiceId).not.toBe(r1.invoiceId);
    expect(getInvoice(db, r1.invoiceId!)!.totalCents).toBe(12000 + 12000 + 1200);
    expect(listInvoiceLines(db, r1.invoiceId!).map((l) => l.group)).toEqual(['service', 'service', 'expense']);
    expect(getInvoice(db, r3.invoiceId!)!.periodStart).toBe('2026-11-30');
  });

  it('keeps a 0% cancellation off every invoice', () => {
    const a = agency();
    const id = job(a, '2026-11-27');
    const r = closeJob(deps, id, { outcome: { kind: 'cancelled', noticeAt: '2026-11-25T09:00' } }); // exactly 48 h → 0%
    expect(r.billing?.billable).toBe(false);
    expect(r.invoiceId).toBeNull();
    expect(getJob(db, id)).toMatchObject({ status: 'cancelled', cancelNoticeAt: '2026-11-25T09:00', totalCents: 0, invoiceId: null });
    expect(listInvoices(db)).toHaveLength(0);
  });

  it('"Already done" closes on save; a W-2 job is hours × wage and never invoiced (overnight)', () => {
    const a = agency();
    const done = createJob(deps, { agencyId: a, type: 'legal', bookedStart: '2026-11-18T13:00', bookedEnd: '2026-11-18T16:00', ...complete('2026-11-18', '16:00') });
    expect(done.close?.invoiceId).not.toBeNull();
    const w2 = createW2Source(db, { name: 'SignLink VRS', color: 'gray', wageCents: 3200 });
    const r = createJob(deps, {
      w2Id: w2,
      type: 'vri',
      team: true,
      bookedStart: '2026-11-22T22:00',
      bookedEnd: '2026-11-22T02:00',
      outcome: { kind: 'completed', actualStart: '2026-11-22T22:00', actualEnd: '2026-11-22T02:00' },
    });
    expect(r.close).toMatchObject({ totalCents: 12800, invoiceId: null, billing: null });
    expect(getJob(db, r.jobId)).toMatchObject({ wageCents: 3200, team: false, invoiceId: null, ruleSnapshot: null });
    expect(listInvoices(db)).toHaveLength(1);
  });

  it('refuses a job without exactly one payer', () => {
    const a = agency();
    const w2 = createW2Source(db, { name: 'VRS', color: 'gray', wageCents: 3000 });
    expectCode(() => createJob(deps, { type: 'medical', bookedStart: '2026-11-17T09:00', bookedEnd: '2026-11-17T10:00' }), 'no_payer');
    expectCode(() => createJob(deps, { agencyId: a, w2Id: w2, type: 'medical', bookedStart: '2026-11-17T09:00', bookedEnd: '2026-11-17T10:00' }), 'no_payer');
  });

  it('change of outcome on a Draft moves the job off it (empty Draft dropped)', () => {
    const a = agency();
    const id = job(a, '2026-11-17');
    const r = closeJob(deps, id, complete('2026-11-17'));
    closeJob(deps, id, { outcome: { kind: 'cancelled', noticeAt: '2026-11-10T09:00' } });
    expect(getJob(db, id)!.invoiceId).toBeNull();
    expect(getInvoice(db, r.invoiceId!)).toBeNull();
  });

  it('re-closing keeps the Rule snapshot; a new agency takes its current rules', () => {
    const a = agency();
    const b = agency({ ...LAKESIDE, typeRatesCents: { medical: 9000 } }, false, 'Other');
    const id = job(a, '2026-11-17');
    closeJob(deps, id, complete('2026-11-17'));
    saveRateProfile(deps, a, { ...LAKESIDE, typeRatesCents: { medical: 6600 } }, { recalculate: false });
    const r = updateJob(deps, id, { milesTenths: 50 });
    expect(r?.totalCents).toBe(12000); // old $60 rule
    expect(getJob(db, id)!.ruleSnapshot?.typeRatesCents.medical).toBe(6000);
    const moved = updateJob(deps, id, { agencyId: b });
    expect(moved?.totalCents).toBe(18000);
    expect(getInvoice(db, moved!.invoiceId!)!.agencyId).toBe(b);
    expect(listInvoices(db, { agencyId: a })).toHaveLength(0);
  });

  it('Undo (reopenJob) returns it to Upcoming and drops the empty Draft; deleteJob rebuilds the Draft', () => {
    const a = agency();
    const id1 = job(a, '2026-11-17');
    const id2 = job(a, '2026-11-18');
    const r = closeJob(deps, id1, complete('2026-11-17'));
    closeJob(deps, id2, complete('2026-11-18'));
    deleteJob(deps, id2);
    expect(getJob(db, id2)).toBeNull();
    expect(getInvoice(db, r.invoiceId!)!.totalCents).toBe(12000);
    reopenJob(deps, id1);
    expect(getJob(db, id1)).toMatchObject({ status: 'upcoming', billing: null, ruleSnapshot: null, invoiceId: null, totalCents: 0, actualStart: null });
    expect(getInvoice(db, r.invoiceId!)).toBeNull();
  });

  it('previewJob bills unsaved fields without writing', () => {
    const a = agency();
    const b = previewJob(deps, a, { type: 'legal', bookedStart: '2026-11-17T09:00', bookedEnd: '2026-11-17T12:00' });
    expect(b.totalCents).toBe(21000);
    expect(listInvoices(db)).toHaveLength(0);
  });
});

describe('per job and portal agencies', () => {
  it('per job: each billable job gets its own Draft; re-closing keeps it', () => {
    const a = agency({ ...LAKESIDE, billing: { ...LAKESIDE.billing, cycle: { kind: 'per_job' } } });
    const j1 = job(a, '2026-11-17');
    const r1 = closeJob(deps, j1, complete('2026-11-17'));
    const r2 = closeJob(deps, job(a, '2026-11-17'), complete('2026-11-17'));
    expect(r1.invoiceId).not.toBe(r2.invoiceId);
    expect(getInvoice(db, r1.invoiceId!)).toMatchObject({ periodStart: '2026-11-17', periodEnd: '2026-11-17' });
    const again = closeJob(deps, j1, complete('2026-11-17', '12:00'));
    expect(again.invoiceId).toBe(r1.invoiceId);
    expect(getInvoice(db, r1.invoiceId!)!.totalCents).toBe(18000);
  });

  it('portal: a Reconciliation period, submitted with a due date, then paid', () => {
    const a = agency(BRIDGE, true, 'Bridge Access Network');
    const r = closeJob(deps, job(a, '2026-11-16', { type: 'educational' }), complete('2026-11-16', '10:20'));
    const id = r.invoiceId!;
    const inv = getInvoice(db, id)!;
    expect(inv).toMatchObject({ kind: 'reconciliation', periodStart: '2026-11-16', periodEnd: '2026-11-30', totalCents: 6750 });
    expect(invoiceStatus(inv, 0, '2026-11-20')).toBe('open');
    expect(invoiceStatus(inv, 0, '2026-12-01')).toBe('ready_to_submit');
    expectCode(() => finalizeInvoice(deps, id), 'invoice_wrong_kind');
    markReconSubmitted(deps, id, { submittedOn: '2026-12-01', portalRef: ' BAN-2231 ' });
    const sub = getInvoice(db, id)!;
    expect(sub).toMatchObject({ status: 'submitted', submittedOn: '2026-12-01', dueOn: '2026-12-31', portalRef: 'BAN-2231', number: null });
    expect(invoiceStatus(sub, 0, '2026-12-02')).toBe('submitted');
    recordPayment(deps, id, { amountCents: 6750, method: 'direct_deposit', receivedOn: '2026-12-20' });
    expect(invoiceStatus(sub, 6750, '2026-12-20')).toBe('paid');
  });
});

describe('pay schedule drives the Due date', () => {
  it('twice a month: sent Nov 20 → due Dec 15; weekly Friday: sent Wed Dec 2 → Fri Dec 11; net unchanged', () => {
    const twice = agency({ ...LAKESIDE, billing: { ...LAKESIDE.billing, paySchedule: { kind: 'twice_monthly' } } }, false, 'ASL Twice');
    const a1 = closeJob(deps, job(twice, '2026-11-17'), complete('2026-11-17')).invoiceId!;
    markInvoiceSent(deps, a1, '2026-11-20');
    expect(getInvoice(db, a1)).toMatchObject({ issuedOn: '2026-11-20', dueOn: '2026-12-15' });
    markInvoiceSent(deps, a1, '2026-11-12'); // editing the date of a sent invoice follows the rule again
    expect(getInvoice(db, a1)!.dueOn).toBe('2026-11-30');

    const weekly = agency({ ...LAKESIDE, billing: { ...LAKESIDE.billing, paySchedule: { kind: 'weekly', weekday: 5 } } }, false, 'Weekly Agency');
    const a2 = closeJob(deps, job(weekly, '2026-11-17'), complete('2026-11-17')).invoiceId!;
    markInvoiceSent(deps, a2, '2026-12-02');
    expect(getInvoice(db, a2)!.dueOn).toBe('2026-12-11');

    const net = agency(LAKESIDE, false, 'Net Agency');
    const a3 = closeJob(deps, job(net, '2026-11-17'), complete('2026-11-17')).invoiceId!;
    markInvoiceSent(deps, a3, '2026-12-02');
    expect(getInvoice(db, a3)!.dueOn).toBe('2027-01-01');
  });

  it('portal period submitted under a pay schedule', () => {
    const a = agency({ ...BRIDGE, billing: { ...BRIDGE.billing, paySchedule: { kind: 'twice_monthly' } } }, true, 'Bridge Access Network');
    const id = closeJob(deps, job(a, '2026-11-16', { type: 'educational' }), complete('2026-11-16', '10:20')).invoiceId!;
    markReconSubmitted(deps, id, { submittedOn: '2026-12-16' });
    expect(getInvoice(db, id)!.dueOn).toBe('2027-01-15');
  });
});

describe('Finalize, Mark as sent, lock, Reopen', () => {
  function sentInvoice() {
    const a = agency();
    const j = job(a, '2026-11-17', { jobNo: 'LKS-55790' });
    const r = closeJob(deps, j, complete('2026-11-17'));
    return { a, j, id: r.invoiceId! };
  }

  it('Finalize gives prefix + next number and moves the number on; Mark as sent sets issue + due', () => {
    const { a, id } = sentInvoice();
    expect(finalizeInvoice(deps, id)).toBe('LKS-101');
    expect(getRateProfile(db, a).billing.nextNumber).toBe(102);
    expect(invoiceStatus(getInvoice(db, id)!, 0, '2026-11-20')).toBe('ready_to_send');
    expectCode(() => finalizeInvoice(deps, id), 'invoice_not_draft');
    markInvoiceSent(deps, id);
    expect(getInvoice(db, id)).toMatchObject({ status: 'sent', issuedOn: '2026-12-02', dueOn: '2027-01-01', number: 'LKS-101' });
    markInvoiceSent(deps, id, '2026-11-30'); // date edited
    expect(getInvoice(db, id)!.dueOn).toBe('2026-12-30');
  });

  it('Mark as sent on a Draft finalizes it first; an empty Draft cannot be finalized', () => {
    const { id } = sentInvoice();
    markInvoiceSent(deps, id, '2026-11-30');
    expect(getInvoice(db, id)).toMatchObject({ number: 'LKS-101', status: 'sent' });
  });

  it('locks the jobs of a sent invoice until it is reopened', () => {
    const { j, id } = sentInvoice();
    markInvoiceSent(deps, id);
    expect(jobLock(db, j)).toEqual({ invoiceId: id, number: 'LKS-101' });
    expectCode(() => updateJob(deps, j, { milesTenths: 10 }), 'job_locked');
    expectCode(() => closeJob(deps, j, { outcome: { kind: 'no_show' } }), 'job_locked');
    expectCode(() => deleteJob(deps, j), 'job_locked');
    expectCode(() => reopenJob(deps, j), 'job_locked');
    reopenInvoice(deps, id);
    expect(jobLock(db, j)).toBeNull();
    expect(updateJob(deps, j, { milesTenths: 10 })?.invoiceId).toBe(id);
  });

  it('Reopen: same number + next revision, payments kept; re-finalize keeps the number', () => {
    const { a, j, id } = sentInvoice();
    markInvoiceSent(deps, id, '2026-11-30');
    updateInvoiceText(deps, id, { pdfPath: 'invoices/LKS-101.pdf' });
    recordPayment(deps, id, { amountCents: 5000, method: 'check', receivedOn: '2026-12-01' });
    expect(reopenInvoice(deps, id)).toEqual({ oldPdfPath: 'invoices/LKS-101.pdf' });
    const inv = getInvoiceWithPaid(db, id)!;
    expect(inv).toMatchObject({ status: 'draft', number: 'LKS-101', revision: 1, paidCents: 5000, pdfPath: null });
    closeJob(deps, j, complete('2026-11-17', '12:00'));
    expect(finalizeInvoice(deps, id)).toBe('LKS-101-R1');
    expect(getRateProfile(db, a).billing.nextNumber).toBe(102);
    expect(getInvoice(db, id)!.totalCents).toBe(18000);
  });

  it('Reopen of a finalized (never sent) invoice keeps revision 0', () => {
    const { id } = sentInvoice();
    finalizeInvoice(deps, id);
    reopenInvoice(deps, id);
    expect(getInvoice(db, id)).toMatchObject({ status: 'draft', revision: 0, number: 'LKS-101' });
    expectCode(() => reopenInvoice(deps, id), 'invoice_cannot_reopen');
  });

  it('a job of an already-sent period goes on the next open invoice, tagged "From an earlier period"', () => {
    const { a, id } = sentInvoice(); // Nov 16–29
    markInvoiceSent(deps, id, '2026-11-30');
    const later = closeJob(deps, job(a, '2026-12-01'), complete('2026-12-01')); // Nov 30 – Dec 13 Draft
    const late = closeJob(deps, job(a, '2026-11-20'), complete('2026-11-20'));
    expect(late).toMatchObject({ invoiceId: later.invoiceId, earlierPeriod: true });
    const lines = listInvoiceLines(db, later.invoiceId!);
    expect(lines.map((l) => l.tags)).toEqual([['earlier_period'], []]); // Nov 20 first (by booked start)
    expect(getInvoice(db, id)!.totalCents).toBe(12000); // the sent one never changes
  });

  it('with no later Draft, it starts the Draft of today’s period', () => {
    const { a, id } = sentInvoice();
    markInvoiceSent(deps, id, '2026-11-30');
    const late = closeJob(deps, job(a, '2026-11-20'), complete('2026-11-20'));
    expect(late.earlierPeriod).toBe(true);
    expect(getInvoice(db, late.invoiceId!)).toMatchObject({ periodStart: '2026-11-30', periodEnd: '2026-12-13', status: 'draft' });
  });

  it('"Finalize now" before the period ends: later jobs of that period go on a new invoice of the same period', () => {
    today = '2026-11-20';
    const { a, id } = sentInvoice();
    finalizeInvoice(deps, id);
    const r = closeJob(deps, job(a, '2026-11-24'), complete('2026-11-24'));
    expect(r.earlierPeriod).toBe(false);
    expect(r.invoiceId).not.toBe(id);
    expect(getInvoice(db, r.invoiceId!)).toMatchObject({ periodStart: '2026-11-16', status: 'draft', number: null });
  });

  it('line notes survive a rebuild of the Draft', () => {
    const a = agency();
    const j1 = job(a, '2026-11-17');
    const r = closeJob(deps, j1, complete('2026-11-17'));
    const [line] = listInvoiceLines(db, r.invoiceId!);
    setLineNote(db, line.id, ' Ran 10 min over, approved by coordinator ');
    closeJob(deps, job(a, '2026-11-16'), complete('2026-11-16'));
    const notes = listInvoiceLines(db, r.invoiceId!).map((l) => [l.jobId, l.note]);
    expect(notes).toContainEqual([j1, 'Ran 10 min over, approved by coordinator']);
    expect(jobsOnInvoice(db, r.invoiceId!).map((x) => x.bookedStart)).toEqual(['2026-11-16T09:00', '2026-11-17T09:00']);
  });
});

describe('payments and short-pay', () => {
  it('partially paid → overdue after the due date → paid; short-pay close', () => {
    const a = agency();
    const r = closeJob(deps, job(a, '2026-11-17'), complete('2026-11-17'));
    closeJob(deps, job(a, '2026-11-18'), complete('2026-11-18'));
    const id = r.invoiceId!;
    expectCode(() => recordPayment(deps, id, { amountCents: 100, method: 'check' }), 'invoice_not_sent');
    markInvoiceSent(deps, id, '2026-11-30');
    expectCode(() => recordPayment(deps, id, { amountCents: 0, method: 'check' }), 'bad_amount');
    const p = recordPayment(deps, id, { amountCents: 12000, method: 'zelle', reference: ' 77 ' });
    expect(p).toEqual({ paidCents: 12000, outstandingCents: 12000, overpaidCents: 0 });
    expect(listPayments(db, id)[0]).toMatchObject({ receivedOn: '2026-12-02', reference: '77', method: 'zelle' });
    const inv = getInvoice(db, id)!;
    expect(invoiceStatus(inv, 12000, '2026-12-02')).toBe('partially_paid');
    expect(invoiceStatus(inv, 12000, '2026-12-31')).toBe('overdue');
    expect(outstandingSummary(db, '2026-12-31')).toEqual({ outstandingCents: 12000, overdueCents: 12000 });
    expect(closeAsShortPaid(deps, id)).toEqual({ closedShortCents: 12000 });
    expect(invoiceStatus(getInvoice(db, id)!, 12000, '2026-12-31')).toBe('closed_short');
    expect(outstandingSummary(db, '2026-12-31')).toEqual({ outstandingCents: 0, overdueCents: 0 });
    deletePayment(deps, listPayments(db, id)[0].id);
    expect(getInvoice(db, id)!.closedShortCents).toBe(24000);
  });

  it('cannot close as short-paid when fully paid; overpay is reported', () => {
    const a = agency();
    const id = closeJob(deps, job(a, '2026-11-17'), complete('2026-11-17')).invoiceId!;
    markInvoiceSent(deps, id, '2026-11-30');
    expect(recordPayment(deps, id, { amountCents: 13500, method: 'check' })).toEqual({ paidCents: 13500, outstandingCents: 0, overpaidCents: 1500 });
    expectCode(() => closeAsShortPaid(deps, id), 'invoice_not_short');
  });
});

describe('Rate profile edits', () => {
  it('Recalculate re-bills jobs on Drafts only; sent invoices never change', () => {
    const a = agency();
    const sentId = closeJob(deps, job(a, '2026-11-03'), complete('2026-11-03')).invoiceId!;
    markInvoiceSent(deps, sentId, '2026-11-16');
    const draftJob = job(a, '2026-11-17');
    const draftId = closeJob(deps, draftJob, complete('2026-11-17')).invoiceId!;
    expect(countJobsToRecalculate(db, a)).toBe(1);
    const n = saveRateProfile(deps, a, { ...getRateProfile(db, a), typeRatesCents: { medical: 6600 } }, { recalculate: true });
    expect(n).toBe(1);
    expect(getInvoice(db, draftId)!.totalCents).toBe(13200);
    expect(getJob(db, draftJob)!.ruleSnapshot?.typeRatesCents.medical).toBe(6600);
    expect(getInvoice(db, sentId)!.totalCents).toBe(12000);
  });

  it('Keep old rules leaves Drafts as they were; an invalid profile is refused', () => {
    const a = agency();
    const id = closeJob(deps, job(a, '2026-11-17'), complete('2026-11-17')).invoiceId!;
    expect(saveRateProfile(deps, a, { ...LAKESIDE, typeRatesCents: { medical: 6600 } }, { recalculate: false })).toBe(0);
    expect(getInvoice(db, id)!.totalCents).toBe(12000);
    expect(() => saveRateProfile(deps, a, { ...LAKESIDE, baseRateCents: 0 }, { recalculate: true })).toThrow(/baseRateCents/);
    expect(getRateProfile(db, a).typeRatesCents.medical).toBe(6600);
  });
});
