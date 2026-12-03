/**
 * S-16a Export CSV — the four files of one calendar year (product.md S-16). Rows only for closed jobs (by booked
 * date), payments received in the year, expenses / miles of closed jobs, CEUs. Money "120.00", dates ISO.
 */
import { ne } from 'drizzle-orm';

import { jobRateCents } from '@/domain/billing';
import { STATUS_LABEL } from '@/domain/periods';
import { ASSIGNMENT_TYPE_LABEL, EXPENSE_KIND_LABEL } from '@/domain/text';
import { dateOf, spanMinutes } from '@/domain/time';

import { listAgencies } from '@/db/repos/agencies';
import { listCeuEntries } from '@/db/repos/ceu';
import { displayNumber, listInvoices } from '@/db/repos/invoices';
import { closedJobsBetween } from '@/db/repos/jobs';
import { paymentsReceivedBetween } from '@/db/repos/payments';
import { listW2Sources } from '@/db/repos/w2';
import { expenses as expensesTable, jobs as jobsTable, payments as paymentsTable } from '@/db/schema';
import type { AppDb, Expense, Job } from '@/db/types';
import { toCsv, type Cell } from '@/csv/csv';
import { csvMoney, periodLong } from '@/features/invoices/format';
import { methodLabel } from '@/features/invoices/model';
import { invoiceStatus } from '@/services/invoicing';

export const CSV_KINDS = ['jobs', 'payments', 'expenses', 'ceus'] as const;
export type CsvKind = (typeof CSV_KINDS)[number];

export const JOB_COLUMNS = [
  'date',
  'agency_or_employer',
  'income_type',
  'job_number',
  'assignment_type',
  'outcome',
  'booked_start',
  'booked_end',
  'actual_start',
  'actual_end',
  'billable_hours',
  'hourly_rate',
  'services',
  'surcharges',
  'miles',
  'mileage_amount',
  'travel_time_amount',
  'reimbursed_expenses',
  'unreimbursed_expenses',
  'total',
  'invoice_number',
  'invoice_status',
] as const;
export const PAYMENT_COLUMNS = ['date', 'agency', 'invoice_number', 'period_start', 'period_end', 'amount', 'method', 'reference'] as const;
export const EXPENSE_COLUMNS = ['date', 'agency_or_employer', 'job_number', 'item', 'miles_driven', 'paid_miles', 'amount', 'reimbursed'] as const;
export const CEU_COLUMNS = ['date', 'title', 'provider', 'ceus', 'category', 'note'] as const;

export function csvFileName(kind: CsvKind, year: number): string {
  return `terpbook-${kind === 'expenses' ? 'expenses-miles' : kind}-${year}.csv`;
}

const hours = (minutes: number) => (minutes / 60).toFixed(2);
const tenths = (n: number) => String(n / 10);

/** Closed jobs of the year, by booked start (only that year is read: was every closed job, then filtered). */
function yearJobs(db: AppDb, year: number): Job[] {
  return closedJobsBetween(db, `${year}-01-01`, `${year}-12-31`);
}

function names(db: AppDb) {
  const agencies = new Map(listAgencies(db, { includeArchived: true }).map((a) => [a.id, a.name]));
  const w2 = new Map(listW2Sources(db, { includeArchived: true }).map((w) => [w.id, w.name]));
  return (j: Job) => (j.agencyId !== null ? (agencies.get(j.agencyId) ?? '') : j.w2Id !== null ? (w2.get(j.w2Id) ?? '') : '');
}

export function jobsCsv(db: AppDb, year: number, today: string): string {
  const payer = names(db);
  const invoices = new Map(listInvoices(db).map((i) => [i.id, i]));
  const exps = db.select().from(expensesTable).all() as Expense[];
  const unreimbursed = new Map<number, number>();
  for (const e of exps) if (!e.reimbursable) unreimbursed.set(e.jobId, (unreimbursed.get(e.jobId) ?? 0) + e.amountCents);
  const rows: Cell[][] = yearJobs(db, year).map((j) => {
    const w2 = j.w2Id !== null;
    const done = j.status === 'completed';
    const lines = !w2 && j.billing?.billable ? j.billing.lines : [];
    const sum = (f: (l: (typeof lines)[number]) => boolean) => lines.filter(f).reduce((s, l) => s + l.amountCents, 0);
    let rate = 0;
    let services = 0;
    let surcharges = 0;
    let billMinutes = 0;
    if (w2) {
      rate = j.wageCents ?? 0;
      services = j.totalCents;
      billMinutes = done ? spanMinutes(j.actualStart ?? j.bookedStart, j.actualEnd ?? j.bookedEnd) : 0;
    } else if (j.ruleSnapshot) {
      rate = jobRateCents(j, j.ruleSnapshot);
      billMinutes = j.billing?.billable ? j.billing.billableMinutes : 0;
      for (const l of lines.filter((x) => x.group === 'service')) {
        const base = Math.round(((l.minutes ?? 0) * rate) / 60);
        const extra = Math.max(0, l.amountCents - base);
        surcharges += extra;
        services += l.amountCents - extra;
      }
    }
    const inv = j.invoiceId !== null ? invoices.get(j.invoiceId) : undefined;
    return [
      dateOf(j.bookedStart),
      payer(j),
      w2 ? 'W-2' : '1099',
      j.jobNo,
      ASSIGNMENT_TYPE_LABEL[j.type],
      j.status,
      j.bookedStart,
      j.bookedEnd,
      done ? (j.actualStart ?? j.bookedStart) : '',
      done ? (j.actualEnd ?? j.bookedEnd) : '',
      hours(billMinutes),
      csvMoney(rate),
      csvMoney(services),
      csvMoney(surcharges),
      tenths(j.milesTenths),
      csvMoney(sum((l) => l.tags.includes('mileage'))),
      csvMoney(sum((l) => l.tags.includes('travel_time'))),
      csvMoney(sum((l) => l.group === 'expense')),
      csvMoney(unreimbursed.get(j.id) ?? 0),
      csvMoney(j.totalCents),
      inv ? (displayNumber(inv) ?? '') : '',
      inv ? STATUS_LABEL[invoiceStatus(inv, inv.paidCents, today)] : '',
    ];
  });
  return toCsv(JOB_COLUMNS, rows);
}

export function paymentsCsv(db: AppDb, year: number): string {
  const invoices = new Map(listInvoices(db).map((i) => [i.id, i]));
  const rows: Cell[][] = paymentsReceivedBetween(db, `${year}-01-01`, `${year}-12-31`).map((p) => {
    const inv = invoices.get(p.invoiceId);
    const number = inv ? (displayNumber(inv) ?? (inv.kind === 'reconciliation' ? `${periodLong(inv.periodStart, inv.periodEnd)} (portal)` : '')) : '';
    return [p.receivedOn, p.agencyName, number, inv?.periodStart, inv?.periodEnd, csvMoney(p.amountCents), methodLabel(p.method), p.reference];
  });
  return toCsv(PAYMENT_COLUMNS, rows);
}

export function expensesCsv(db: AppDb, year: number): string {
  const payer = names(db);
  const exps = db.select().from(expensesTable).all() as Expense[];
  const byJob = new Map<number, Expense[]>();
  for (const e of exps) byJob.set(e.jobId, [...(byJob.get(e.jobId) ?? []), e]);
  const rows: Cell[][] = [];
  for (const j of yearJobs(db, year)) {
    const date = dateOf(j.bookedStart);
    if (j.milesTenths > 0) {
      const lines = j.billing?.billable ? j.billing.lines.filter((l) => l.tags.includes('mileage')) : [];
      const paid = lines.reduce((s, l) => s + (l.milesTenths ?? 0), 0);
      const amount = lines.reduce((s, l) => s + l.amountCents, 0);
      rows.push([date, payer(j), j.jobNo, 'Mileage', tenths(j.milesTenths), tenths(paid), csvMoney(amount), amount > 0 ? 'yes' : 'no']);
    }
    for (const e of byJob.get(j.id) ?? []) {
      rows.push([date, payer(j), j.jobNo, EXPENSE_KIND_LABEL[e.kind], '', '', csvMoney(e.amountCents), e.reimbursable ? 'yes' : 'no']);
    }
  }
  return toCsv(EXPENSE_COLUMNS, rows);
}

export function ceusCsv(db: AppDb, year: number): string {
  const rows: Cell[][] = listCeuEntries(db)
    .filter((c) => c.date.startsWith(`${year}-`))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((c) => [c.date, c.title, c.provider, (c.ceusTenths / 10).toFixed(1), c.category, c.note]);
  return toCsv(CEU_COLUMNS, rows);
}

export function buildCsv(db: AppDb, kind: CsvKind, year: number, today: string): string {
  switch (kind) {
    case 'jobs':
      return jobsCsv(db, year, today);
    case 'payments':
      return paymentsCsv(db, year);
    case 'expenses':
      return expensesCsv(db, year);
    case 'ceus':
      return ceusCsv(db, year);
  }
}

/** Years that have closed jobs, payments or CEUs (plus this year), newest first. */
export function exportYears(db: AppDb, today: string): number[] {
  const ys = new Set<number>([Number(today.slice(0, 4))]);
  for (const j of db.select({ s: jobsTable.bookedStart }).from(jobsTable).where(ne(jobsTable.status, 'upcoming')).all()) ys.add(Number(j.s.slice(0, 4)));
  for (const p of db.select({ d: paymentsTable.receivedOn }).from(paymentsTable).all()) ys.add(Number(p.d.slice(0, 4)));
  for (const c of listCeuEntries(db)) ys.add(Number(c.date.slice(0, 4)));
  return [...ys].sort((a, b) => b - a);
}
