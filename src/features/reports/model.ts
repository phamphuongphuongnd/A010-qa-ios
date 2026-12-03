/**
 * S-16 Reports (product.md S-16, mockup 13) from SQLite — pure function of (db, range, mode). Tested on the §8 sample:
 * November by job date = Billed $3,410.42 · Received $937.50 · Outstanding $418.50 (+ $2,054.42 not sent yet) ·
 * W-2 $384.00 · Miles 206 / paid 96 / $67.20 · Cancellations 4 (3 billable, 1 not) · No-shows 2.
 *
 * Definitions (product.md is silent on some):
 * - By job date: a closed job counts in the period of its booked start. Its share of an invoice's payments is the
 *   invoice's paid amount split over the invoice's jobs in proportion to their line amounts (last job takes the
 *   rounding rest); Outstanding / Short-paid = the job's lines minus that share, on Sent / Submitted / Closed-short
 *   invoices; "not sent yet" = lines on Draft / finalized invoices.
 * - By payment date: Received (card, agency table, chart bars) = payments whose date falls in the period. Billed,
 *   hours, miles, expenses and cancellations stay by job date (cash in vs work done).
 * - Hours = billable hours of agency jobs (0 for a 0% cancellation); W-2 hours = worked time.
 */
import { EXPENSE_KIND_LABEL } from '@/domain/text';
import { addDays, dateOf, spanMinutes } from '@/domain/time';
import type { ExpenseKind, LocalDate } from '@/domain/types';

import { listAgencies } from '@/db/repos/agencies';
import { listInvoices, type InvoiceWithPaid } from '@/db/repos/invoices';
import { closedJobsBetween, hasClosedJobs } from '@/db/repos/jobs';
import { paymentsReceivedBetween } from '@/db/repos/payments';
import { rawRows } from '@/db/raw';
import type { Agency, AppDb, Job } from '@/db/types';
import { agencyShortName } from '@/features/invoices/format';

export type ReportRange = 'this_month' | 'last_month' | 'this_year' | 'custom';
export type ReportMode = 'job' | 'payment';
export interface Period {
  start: LocalDate;
  end: LocalDate;
}

function monthEnd(month: string): LocalDate {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
}

/** Period of a preset on `today` (custom → `custom`, default this year). */
export function reportPeriod(range: ReportRange, today: LocalDate, custom?: Period): Period {
  const month = today.slice(0, 7);
  switch (range) {
    case 'this_month':
      return { start: `${month}-01`, end: monthEnd(month) };
    case 'last_month': {
      const prev = addDays(`${month}-01`, -1).slice(0, 7);
      return { start: `${prev}-01`, end: monthEnd(prev) };
    }
    case 'this_year':
      return { start: `${today.slice(0, 4)}-01-01`, end: `${today.slice(0, 4)}-12-31` };
    case 'custom':
      return custom && custom.start <= custom.end ? custom : { start: `${today.slice(0, 4)}-01-01`, end: today };
  }
}

export interface AgencyReportRow {
  id: number;
  name: string;
  color: string;
  jobs: number;
  minutes: number;
  billedCents: number;
  receivedCents: number;
  shortPaidCents: number;
}

export interface MonthBar {
  /** 'YYYY-MM'. */
  month: string;
  c1099: number;
  w2: number;
}

export interface ReportModel {
  /** At least one closed job anywhere (else the empty state). */
  hasAny: boolean;
  period: Period;
  billedCents: number;
  receivedCents: number;
  outstandingCents: number;
  notSentCents: number;
  shortPaidCents: number;
  w2Cents: number;
  w2Jobs: number;
  w2Minutes: number;
  year: number;
  months: MonthBar[];
  agencies: AgencyReportRow[];
  miles: { totalTenths: number; byAgency: { name: string; tenths: number }[]; paidTenths: number; mileageCents: number };
  expenses: { reimbursed: { kind: ExpenseKind; label: string; cents: number }[]; notReimbursed: { kind: ExpenseKind; label: string; cents: number }[] };
  cancellations: { cancelled: number; billable: number; notBillable: number; noShows: number };
}

const inP = (d: LocalDate, p: Period) => d >= p.start && d <= p.end;

/** Per job: its line amount on its invoice, its share of the invoice's payments, and the invoice. */
export interface JobMoney {
  lineCents: number;
  paidCents: number;
  invoice: InvoiceWithPaid;
}

export function jobMoney(db: AppDb): Map<number, JobMoney> {
  const invoices = new Map(listInvoices(db).map((i) => [i.id, i]));
  const byInvoice = new Map<number, Map<number, number>>();
  for (const l of rawRows<{ invoiceId: number; jobId: number | null; amount: number }>(
    db,
    'select invoice_id as invoiceId, job_id as jobId, amount_cents as amount from invoice_lines',
  )) {
    if (l.jobId === null) continue;
    const m = byInvoice.get(l.invoiceId) ?? new Map<number, number>();
    m.set(l.jobId, (m.get(l.jobId) ?? 0) + l.amount);
    byInvoice.set(l.invoiceId, m);
  }
  const out = new Map<number, JobMoney>();
  for (const [invoiceId, perJob] of byInvoice) {
    const inv = invoices.get(invoiceId);
    if (!inv) continue;
    const entries = [...perJob.entries()];
    const total = entries.reduce((s, [, a]) => s + a, 0);
    const paid = Math.min(inv.paidCents, total);
    let given = 0;
    entries.forEach(([jobId, amount], i) => {
      const share = i === entries.length - 1 ? paid - given : total > 0 ? Math.floor((paid * amount) / total) : 0;
      given += share;
      out.set(jobId, { lineCents: amount, paidCents: share, invoice: inv });
    });
  }
  return out;
}

/** Closed jobs the report reads: its period and the chart's whole year (no Rule snapshot — 3 years of jobs took 269 ms). */
function closedJobs(db: AppDb, period: Period, year: number) {
  const from = period.start < `${year}-01-01` ? period.start : `${year}-01-01`;
  const to = period.end > `${year}-12-31` ? period.end : `${year}-12-31`;
  return closedJobsBetween(db, from, to, { rules: false });
}

function workedMinutes(j: Pick<Job, 'status' | 'actualStart' | 'actualEnd' | 'bookedStart' | 'bookedEnd'>): number {
  return j.status === 'completed' ? spanMinutes(j.actualStart ?? j.bookedStart, j.actualEnd ?? j.bookedEnd) : 0;
}

export function buildReport(db: AppDb, period: Period, mode: ReportMode): ReportModel {
  const year = Number(period.end.slice(0, 4));
  const all = closedJobs(db, period, year);
  const agencies = new Map<number, Agency>(listAgencies(db, { includeArchived: true }).map((a) => [a.id, a]));
  const money = jobMoney(db);
  const months: MonthBar[] = Array.from({ length: 12 }, (_, i) => ({ month: `${year}-${String(i + 1).padStart(2, '0')}`, c1099: 0, w2: 0 }));
  const monthIndex = (d: LocalDate) => (Number(d.slice(0, 4)) === year ? Number(d.slice(5, 7)) - 1 : -1);

  const rows = new Map<number, AgencyReportRow>();
  const row = (id: number) => {
    let r = rows.get(id);
    if (!r) {
      const a = agencies.get(id);
      r = { id, name: a?.name ?? '', color: a?.color ?? 'slate', jobs: 0, minutes: 0, billedCents: 0, receivedCents: 0, shortPaidCents: 0 };
      rows.set(id, r);
    }
    return r;
  };

  const m: ReportModel = {
    hasAny: all.length > 0 || hasClosedJobs(db),
    period,
    billedCents: 0,
    receivedCents: 0,
    outstandingCents: 0,
    notSentCents: 0,
    shortPaidCents: 0,
    w2Cents: 0,
    w2Jobs: 0,
    w2Minutes: 0,
    year,
    months,
    agencies: [],
    miles: { totalTenths: 0, byAgency: [], paidTenths: 0, mileageCents: 0 },
    expenses: { reimbursed: [], notReimbursed: [] },
    cancellations: { cancelled: 0, billable: 0, notBillable: 0, noShows: 0 },
  };
  const milesBy = new Map<number, number>();
  const inPeriod = new Set<number>();

  for (const j of all) {
    const d = dateOf(j.bookedStart);
    const mi = monthIndex(d);
    if (j.w2Id !== null) {
      if (mi >= 0) months[mi].w2 += j.totalCents;
      if (!inP(d, period)) continue;
      inPeriod.add(j.id);
      m.w2Cents += j.totalCents;
      m.w2Jobs += 1;
      m.w2Minutes += workedMinutes(j);
      m.miles.totalTenths += j.milesTenths;
    } else if (j.agencyId !== null) {
      if (mode === 'job' && mi >= 0) months[mi].c1099 += j.totalCents;
      if (!inP(d, period)) continue;
      inPeriod.add(j.id);
      const r = row(j.agencyId);
      r.jobs += 1;
      r.minutes += j.billing?.billable ? j.billing.billableMinutes : 0;
      r.billedCents += j.totalCents;
      m.billedCents += j.totalCents;
      const jm = money.get(j.id);
      if (jm) {
        const st = jm.invoice.status;
        const left = Math.max(0, jm.lineCents - jm.paidCents);
        if (mode === 'job') r.receivedCents += jm.paidCents;
        if (st === 'sent' || st === 'submitted') m.outstandingCents += left;
        else if (st === 'closed_short') {
          m.shortPaidCents += left;
          r.shortPaidCents += left;
        } else m.notSentCents += jm.lineCents;
      }
      m.miles.totalTenths += j.milesTenths;
      if (j.milesTenths) milesBy.set(j.agencyId, (milesBy.get(j.agencyId) ?? 0) + j.milesTenths);
      for (const l of j.billing?.billable ? j.billing.lines : []) {
        if (!l.tags.includes('mileage')) continue;
        m.miles.paidTenths += l.milesTenths ?? 0;
        m.miles.mileageCents += l.amountCents;
      }
    } else continue;
    if (j.status === 'cancelled') {
      m.cancellations.cancelled += 1;
      if (j.billing?.billable) m.cancellations.billable += 1;
      else m.cancellations.notBillable += 1;
    } else if (j.status === 'no_show') m.cancellations.noShows += 1;
  }

  if (mode === 'job') {
    m.receivedCents = [...rows.values()].reduce((s, r) => s + r.receivedCents, 0);
  } else {
    for (const p of paymentsReceivedBetween(db, `${year}-01-01`, `${year}-12-31`)) {
      const mi = monthIndex(p.receivedOn);
      if (mi >= 0) months[mi].c1099 += p.amountCents;
    }
    for (const p of paymentsReceivedBetween(db, period.start, period.end)) {
      m.receivedCents += p.amountCents;
      row(p.agencyId).receivedCents += p.amountCents;
    }
  }

  m.agencies = [...rows.values()].sort((a, b) => b.billedCents - a.billedCents || a.id - b.id);
  m.miles.byAgency = [...milesBy.entries()]
    .sort(([a], [b]) => a - b)
    .map(([id, tenths]) => ({ name: agencyShortName(agencies.get(id)?.name ?? ''), tenths }));

  const re = new Map<ExpenseKind, number>();
  const nr = new Map<ExpenseKind, number>();
  for (const e of rawRows<{ jobId: number; kind: ExpenseKind; reimbursable: number; amount: number }>(
    db,
    'select job_id as jobId, kind, reimbursable, amount_cents as amount from expenses',
  )) {
    if (!inPeriod.has(e.jobId)) continue;
    const map = e.reimbursable === 1 ? re : nr;
    map.set(e.kind, (map.get(e.kind) ?? 0) + e.amount);
  }
  const list = (map: Map<ExpenseKind, number>) => [...map.entries()].map(([kind, cents]) => ({ kind, label: EXPENSE_KIND_LABEL[kind], cents }));
  m.expenses = { reimbursed: list(re), notReimbursed: list(nr) };
  return m;
}
