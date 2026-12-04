/**
 * S-11 / S-12 / S-15 view models, read from SQLite (synchronous, for `useLive`). Pure functions of (db, today):
 * tested on the §8 sample with the real engine (__tests__/model.test.ts). Imports repo files directly (never '@/db',
 * which opens the phone database) so Jest can run them on better-sqlite3.
 */

import {
  billingBasis,
  minimumFor,
  explainJob,
  formatDayDate,
  formatDuration,
  formatHours,
  formatRate,
  formatShortDate,
  formatTimeRange,
  formatUsd,
  isOftenDisputed,
  minimumPhrase,
  roundTripTenths,
  suggestCuts,
  surchargeAmount,
  surchargeAmountText,
  ASSIGNMENT_TYPE_LABEL,
  EXPENSE_KIND_LABEL,
  daysOverdue,
  formatMiles,
  dateOf,
  payTermsShort,
} from '@/domain';
import type { LineGroup, LineTag, LocalDate, PaySchedule, RateProfile, SurchargeKind } from '@/domain/types';
import { t } from '@/i18n';

import { getAgency, getRateProfile, listAgencies } from '@/db/repos/agencies';
import { listHolidays } from '@/db/repos/holidays';
import { displayNumber, getInvoiceWithPaid, listInvoiceLines, listInvoices, type InvoiceWithPaid } from '@/db/repos/invoices';
import { expensesOnInvoice, jobsOnInvoice } from '@/db/repos/jobs';
import { listPayments } from '@/db/repos/payments';
import { rawRows } from '@/db/raw';
import type { Agency, AppDb, InvoiceLine, Job, Payment } from '@/db/types';
import { invoiceStatus, type InvoiceDisplayStatus } from '@/services/invoicing';

import { invoiceDeadline, type SubmitDeadline } from './deadline';
import { toJobInput } from '@/services/jobs';
import type { InvoicesSegment } from '@/routes';

import { agencyShortName, hoursDecimal, periodLong, periodShort } from './format';

export type { InvoiceDisplayStatus };

// ---------------------------------------------------------------- status

export function displayStatus(inv: InvoiceWithPaid, today: LocalDate): InvoiceDisplayStatus {
  return invoiceStatus(inv, inv.paidCents, today);
}

/** Unpaid amount of a Sent / Submitted invoice (0 for a Draft, a Paid and a Closed-short one). */
export function outstandingOf(inv: InvoiceWithPaid): number {
  if (inv.status !== 'sent' && inv.status !== 'submitted') return 0;
  return Math.max(0, inv.totalCents - inv.paidCents);
}

const SEGMENT_STATUSES: Record<Exclude<InvoicesSegment, 'all'>, readonly InvoiceDisplayStatus[]> = {
  open: ['draft', 'ready_to_send', 'open', 'ready_to_submit', 'sent', 'submitted', 'partially_paid', 'overdue'],
  sent: ['sent', 'submitted', 'partially_paid', 'overdue'],
  paid: ['paid', 'closed_short'],
};

export function inSegment(status: InvoiceDisplayStatus, segment: InvoicesSegment): boolean {
  return segment === 'all' || SEGMENT_STATUSES[segment].includes(status);
}

/** Order inside an agency: what needs action first (overdue, ready), then the rest, newest period first. */
const RANK: Record<InvoiceDisplayStatus, number> = {
  overdue: 0,
  ready_to_send: 1,
  ready_to_submit: 1,
  partially_paid: 2,
  sent: 3,
  submitted: 3,
  draft: 4,
  open: 4,
  paid: 5,
  closed_short: 6,
};

// ---------------------------------------------------------------- S-11 list

/** B-03: true when a payment's "Date received" falls before the invoice's issue date (ISO dates compare as text). */
export function receivedBeforeIssued(receivedOn: LocalDate, issuedOn: LocalDate | null): boolean {
  return issuedOn !== null && receivedOn < issuedOn;
}

export interface InvoiceListItem {
  id: number;
  recon: boolean;
  title: string;
  amountCents: number;
  status: InvoiceDisplayStatus;
  note: string;
  noteTone?: 'alert';
}

export interface InvoiceListGroup {
  agency: Pick<Agency, 'id' | 'name' | 'color' | 'isPortal'>;
  items: InvoiceListItem[];
}

export interface InvoiceListModel {
  /** Any invoice at all (else the empty state). */
  hasAny: boolean;
  groups: InvoiceListGroup[];
  outstandingCents: number;
  overdueCents: number;
}

/** Rows per mounted slice: All holds ~270 invoices after 3 years, drawn in one ScrollView it took 2–3 s on a Galaxy A13. */
export const SLICE_ROWS = 10;

export type InvoiceListEntry =
  | { kind: 'strip'; key: string }
  | { kind: 'segmentEmpty'; key: string }
  | {
      kind: 'slice';
      key: string;
      group: InvoiceListGroup;
      items: InvoiceListItem[];
      first: boolean;
      last: boolean;
    };

/** The list as virtualised entries: summary strip, then each agency's invoices in slices of SLICE_ROWS (header on the first). */
export function invoiceEntries(m: InvoiceListModel): InvoiceListEntry[] {
  const out: InvoiceListEntry[] = [];
  if (m.outstandingCents > 0) out.push({ kind: 'strip', key: 'strip' });
  if (m.groups.length === 0) out.push({ kind: 'segmentEmpty', key: 'empty' });
  for (const g of m.groups) {
    for (let i = 0; i < g.items.length; i += SLICE_ROWS) {
      out.push({
        kind: 'slice',
        key: `${g.agency.id}:${i}`,
        group: g,
        items: g.items.slice(i, i + SLICE_ROWS),
        first: i === 0,
        last: i + SLICE_ROWS >= g.items.length,
      });
    }
  }
  return out;
}

// Raw SQL (perf2): the query builder mapped every grouped row on the A13 (Invoices tab open).
function jobCounts(db: AppDb): Map<number, number> {
  const rows = rawRows<{ id: number; n: number }>(db, 'select invoice_id as id, count(*) as n from jobs where invoice_id is not null group by invoice_id');
  return new Map(rows.map((r) => [Number(r.id), Number(r.n)]));
}

function lastPaid(db: AppDb): Map<number, LocalDate> {
  const rows = rawRows<{ id: number; d: string | null }>(db, 'select invoice_id as id, max(received_on) as d from payments group by invoice_id');
  return new Map(rows.flatMap((r) => (r.d ? [[Number(r.id), r.d as LocalDate] as const] : [])));
}

/** "LKS-101 · Nov 16–29", "Draft · Nov 30–Dec 13", "Nov 16–30" (portal period). */
export function invoiceTitle(inv: Pick<InvoiceWithPaid, 'kind' | 'number' | 'revision' | 'periodStart' | 'periodEnd'>): string {
  const period = periodShort(inv.periodStart, inv.periodEnd);
  if (inv.kind === 'reconciliation') return period;
  const n = displayNumber(inv);
  return `${n ?? t('invoices:common.draft')} · ${period}`;
}

function rowNote(inv: InvoiceWithPaid, status: InvoiceDisplayStatus, today: LocalDate, jobsOn: number, paidOn: LocalDate | undefined) {
  switch (status) {
    case 'draft':
    case 'open':
      return { note: t('invoices:s11.periodEnds', { date: formatShortDate(inv.periodEnd) }) };
    case 'ready_to_send':
    case 'ready_to_submit':
      return { note: t('invoices:common.jobs', { count: jobsOn }) };
    case 'sent':
    case 'submitted':
      return { note: inv.dueOn ? t('invoices:s11.due', { date: formatShortDate(inv.dueOn) }) : '' };
    case 'partially_paid':
      return { note: t('invoices:s11.outstanding', { amount: formatUsd(outstandingOf(inv)) }) };
    case 'overdue':
      return { note: t('invoices:s11.daysOverdue', { count: daysOverdue(inv.dueOn ?? today, today) }), noteTone: 'alert' as const };
    case 'paid':
      return { note: paidOn ? t('invoices:s11.paidOn', { date: formatShortDate(paidOn) }) : '' };
    case 'closed_short':
      return { note: t('invoices:s11.shortPaid', { amount: formatUsd(inv.closedShortCents ?? 0) }), noteTone: 'alert' as const };
  }
}

/** S-11: invoices grouped by agency (agency order = created order), filtered by the segment. */
export function invoiceList(db: AppDb, segment: InvoicesSegment, today: LocalDate): InvoiceListModel {
  const all = listInvoices(db);
  const counts = jobCounts(db);
  const paidOn = lastPaid(db);
  const agencies = new Map(listAgencies(db, { includeArchived: true }).map((a) => [a.id, a]));
  const byAgency = new Map<number, (InvoiceListItem & { rank: number; start: string })[]>();
  let outstandingCents = 0;
  let overdueCents = 0;
  for (const inv of all) {
    const status = displayStatus(inv, today);
    const left = outstandingOf(inv);
    outstandingCents += left;
    if (status === 'overdue') overdueCents += left;
    if (!inSegment(status, segment)) continue;
    const item = {
      id: inv.id,
      recon: inv.kind === 'reconciliation',
      title: invoiceTitle(inv),
      amountCents: inv.totalCents,
      status,
      ...rowNote(inv, status, today, counts.get(inv.id) ?? 0, paidOn.get(inv.id)),
      rank: RANK[status],
      start: inv.periodStart,
    };
    const list = byAgency.get(inv.agencyId) ?? [];
    list.push(item);
    byAgency.set(inv.agencyId, list);
  }
  const groups: InvoiceListGroup[] = [...byAgency.entries()]
    .sort(([a], [b]) => a - b)
    .flatMap(([agencyId, items]) => {
      const a = agencies.get(agencyId);
      if (!a) return [];
      items.sort((x, y) => x.rank - y.rank || (x.start < y.start ? 1 : x.start > y.start ? -1 : y.id - x.id));
      return [
        {
          agency: { id: a.id, name: a.name, color: a.color, isPortal: a.isPortal },
          items: items.map(({ rank: _r, start: _s, ...rest }) => rest),
        },
      ];
    });
  return { hasAny: all.length > 0, groups, outstandingCents, overdueCents };
}

// ---------------------------------------------------------------- lines

export interface LineTagView {
  label: string;
  tone?: 'neutral' | 'warn';
}

export interface LineView {
  id: number;
  jobId: number | null;
  group: LineGroup;
  date: LocalDate;
  /** "Nov 17". */
  title: string;
  /** "Medical · Team", "Mileage", "Parking". */
  kind: string;
  /** "#LKS-55612 · 2.0 h × $60.00". */
  detail: string;
  amountCents: number;
  tags: LineTagView[];
  tagKeys: readonly LineTag[];
  note: string | null;
  /** Billed minutes (service / travel time lines). */
  minutes: number;
  /** Service lines of a job: when it was typed into the agency's portal (null = not yet). Other lines: undefined. */
  portalEnteredOn?: LocalDate | null;
  // ---- PDF columns
  jobNo: string | null;
  /** Type column ("Legal · Team") — or the whole description of a travel / expense line ("Mileage 34 mi round trip, first 20 unpaid"). */
  pdfType: string;
  /** "9:00–10:00 AM / 9:00–10:10 AM" (service lines only). */
  pdfTime: string;
  /** "2.00", "14 mi", "20 min" — empty for expenses. */
  pdfQty: string;
  pdfRate: string;
  /** Italic line under the row: why the line costs what it does + the user's line note. */
  pdfRemark: string | null;
}

export interface LineGroupView {
  group: LineGroup;
  label: string;
  totalCents: number;
  lines: LineView[];
}

const GROUP_ORDER: LineGroup[] = ['service', 'travel', 'expense'];

function surchargeLabel(kind: SurchargeKind, date: LocalDate, holidayNames: Map<string, string>): string {
  if (kind === 'weekend_holiday') {
    const h = holidayNames.get(date);
    return h ? t('invoices:lines.holiday') : t('invoices:lines.weekend');
  }
  return kind === 'after_hours' ? t('invoices:lines.afterHours') : t('invoices:lines.shortNotice');
}

interface JobCtx {
  job: Job;
  rules: RateProfile | null;
  percent: number;
  noticeMinutes: number | null;
}

function jobContext(job: Job): JobCtx {
  const rules = job.ruleSnapshot;
  let percent = 100;
  let noticeMinutes: number | null = null;
  if (rules && job.status !== 'completed') {
    const basis = billingBasis(toJobInput(job, []), rules);
    percent = basis.percent;
    noticeMinutes = basis.notice ? Math.max(0, basis.notice.minutes) : null;
  }
  return { job, rules, percent, noticeMinutes };
}

function serviceTime(job: Job): string {
  const booked = formatTimeRange(job.bookedStart, job.bookedEnd);
  if (job.status === 'no_show') return `${booked} / ${t('invoices:lines.noShow')}`;
  if (job.status === 'cancelled') return `${booked} / ${t('invoices:lines.cancelled')}`;
  const as = job.actualStart ?? job.bookedStart;
  const ae = job.actualEnd ?? job.bookedEnd;
  if (as === job.bookedStart && ae === job.bookedEnd) return `${booked} / ${t('invoices:pdf.same')}`;
  return `${booked} / ${formatTimeRange(as, ae)}`;
}

function serviceRemark(l: InvoiceLine, ctx: JobCtx, date: LocalDate, holidayNames: Map<string, string>): string | null {
  const rules = ctx.rules;
  const parts: string[] = [];
  if (rules) {
    for (const kind of ['after_hours', 'weekend_holiday', 'short_notice'] as const) {
      if (!l.tags.includes(kind)) continue;
      const amount = surchargeAmountText(surchargeAmount(kind, rules), true);
      const holiday = kind === 'weekend_holiday' ? holidayNames.get(date) : undefined;
      const label = holiday ? t('invoices:pdf.holidayNamed', { name: holiday }) : surchargeLabel(kind, date, holidayNames);
      parts.push(`${label} ${amount}`);
    }
    if (l.tags.includes('no_show')) parts.unshift(t('invoices:pdf.noShow', { percent: ctx.percent }));
    if (l.tags.includes('late_cancel')) {
      parts.unshift(t('invoices:pdf.lateCancel', { notice: formatDuration(ctx.noticeMinutes ?? 0), percent: ctx.percent }));
    }
    if (l.tags.includes('flat_rate')) parts.push(parts.length ? t('invoices:pdf.flatFeeShort') : t('invoices:pdf.flatFee'));
    if (l.tags.includes('rate_override')) parts.push(t('invoices:pdf.rateOverride'));
    if (l.tags.includes('booked_time')) parts.push(parts.length ? t('invoices:pdf.bookedTimeShort') : t('invoices:pdf.bookedTime'));
    if (l.tags.includes('minimum')) {
      parts.push(
        parts.length ? t('invoices:pdf.minimumShort') : t('invoices:pdf.minimum', { minimum: minimumPhrase(minimumFor(ctx.job, rules)) }),
      );
    }
  }
  if (l.tags.includes('earlier_period')) parts.push(t('invoices:pdf.earlierPeriod'));
  const auto = parts.length ? `${parts.join('; ')}.` : '';
  const note = l.note?.trim() ?? '';
  const out = [auto, note].filter(Boolean).join(' ');
  return out || null;
}

/** Tags shown under an S-12 line (product.md S-12: "Minimum applied", "Late cancel 100%", "No-show", …). */
function lineTags(l: InvoiceLine, ctx: JobCtx | undefined, date: LocalDate, holidayNames: Map<string, string>): LineTagView[] {
  const out: LineTagView[] = [];
  const has = (tag: LineTag) => l.tags.includes(tag);
  if (has('late_cancel')) out.push({ label: t('invoices:lines.lateCancel', { percent: ctx?.percent ?? 100 }), tone: 'warn' });
  if (has('no_show')) out.push({ label: t('invoices:lines.noShow'), tone: 'warn' });
  for (const kind of ['after_hours', 'weekend_holiday', 'short_notice'] as const) {
    if (has(kind)) out.push({ label: surchargeLabel(kind, date, holidayNames) });
  }
  if (has('minimum')) out.push({ label: t('invoices:lines.minimum') });
  if (has('booked_time')) out.push({ label: t('invoices:lines.bookedTime') });
  if (has('flat_rate')) out.push({ label: t('invoices:lines.flatFee') });
  if (has('rate_override')) out.push({ label: t('invoices:lines.rateOverride') });
  if (has('earlier_period')) out.push({ label: t('invoices:lines.earlierPeriod') });
  return out;
}

/** `jobs`: the invoice's jobs when the caller already read them (S-12 reads them once for lines, count and explanation). */
export function buildLineViews(db: AppDb, invoiceId: number, jobs: readonly Job[] = jobsOnInvoice(db, invoiceId)): LineView[] {
  const lines = listInvoiceLines(db, invoiceId);
  const jobMap = new Map<number, JobCtx>();
  for (const j of jobs) jobMap.set(j.id, jobContext(j));
  const holidayNames = new Map(listHolidays(db).map((h) => [h.date, h.name]));
  return lines.map((l) => {
    const ctx = l.jobId !== null ? jobMap.get(l.jobId) : undefined;
    const job = ctx?.job;
    const date = job ? dateOf(job.bookedStart) : '';
    const jobNo = job?.jobNo?.trim() || null;
    const hash = jobNo ? `#${jobNo} · ` : '';
    const minutes = l.minutes ?? 0;
    let kind = '';
    let detail = '';
    let pdfType = '';
    let pdfTime = '';
    let pdfQty = '';
    let pdfRate = '';
    let pdfRemark: string | null = null;
    if (l.group === 'service') {
      const type = job ? ASSIGNMENT_TYPE_LABEL[job.type] : '';
      kind = job?.team ? `${type} · ${t('invoices:lines.team')}` : type;
      const flat = l.tags.includes('flat_rate');
      detail = flat ? `${hash}${t('invoices:lines.flatFee')}` : `${hash}${formatHours(minutes)} × ${formatRate(l.rateCents ?? 0)}`;
      pdfType = kind;
      pdfTime = job ? serviceTime(job) : '';
      pdfQty = flat ? t('invoices:pdf.flatQty') : hoursDecimal(minutes);
      pdfRate = flat ? '' : formatRate(l.rateCents ?? 0);
      pdfRemark = ctx ? serviceRemark(l, ctx, date, holidayNames) : l.note;
    } else if (l.group === 'travel') {
      const rules = ctx?.rules;
      if (l.tags.includes('mileage')) {
        kind = t('invoices:lines.mileage');
        const paid = `${formatMiles(l.milesTenths ?? 0)} mi`;
        detail = `${hash}${paid} × ${formatRate(l.rateCents ?? 0)}`;
        const rt = job && rules ? roundTripTenths(job.milesTenths, rules) : (l.milesTenths ?? 0);
        const free = rules?.mileage.freeMiles ?? 0;
        pdfType =
          free > 0
            ? t('invoices:pdf.mileageFree', { miles: formatMiles(rt), free })
            : t('invoices:pdf.mileage', { miles: formatMiles(rt) });
        pdfQty = paid;
      } else {
        kind = t('invoices:lines.travelTime');
        detail = `${hash}${formatDuration(minutes)} × ${formatRate(l.rateCents ?? 0)}/h`;
        const free = rules?.travelTime.freeMinutes ?? 0;
        const total = job?.travelMin ?? minutes;
        pdfType =
          free > 0
            ? t('invoices:pdf.travelTimeFree', { time: formatDuration(total), free: formatDuration(free) })
            : t('invoices:pdf.travelTime', { time: formatDuration(total) });
        pdfQty = formatDuration(minutes);
      }
      pdfRate = formatRate(l.rateCents ?? 0);
      pdfRemark = l.note?.trim() || null;
    } else {
      const label = l.expenseKind ? EXPENSE_KIND_LABEL[l.expenseKind] : t('invoices:lines.expense');
      kind = label;
      detail = `${hash}${t('invoices:lines.reimbursed')}`;
      pdfType = t('invoices:pdf.expense', { label });
      pdfRemark = l.note?.trim() || null;
    }
    return {
      id: l.id,
      jobId: l.jobId,
      group: l.group,
      date,
      title: date ? formatShortDate(date) : '',
      kind,
      detail,
      amountCents: l.amountCents,
      tags: lineTags(l, ctx, date, holidayNames),
      tagKeys: l.tags,
      note: l.note,
      minutes,
      ...(job && l.group === 'service' ? { portalEnteredOn: job.portalEnteredOn } : {}),
      jobNo,
      pdfType,
      pdfTime,
      pdfQty,
      pdfRate,
      pdfRemark,
    };
  });
}

export function groupLines(lines: LineView[]): LineGroupView[] {
  return GROUP_ORDER.flatMap((group) => {
    const ls = lines.filter((l) => l.group === group);
    if (!ls.length) return [];
    return [{ group, label: t(`invoices:lines.group.${group}`), totalCents: ls.reduce((s, l) => s + l.amountCents, 0), lines: ls }];
  });
}

// ---------------------------------------------------------------- explanation

/** Generated "Explanation of charges" sentences, one per job that needs one (engine's `explainJob`). */
export function autoExplanation(db: AppDb, invoiceId: number, agencyName: string, jobs: readonly Job[] = jobsOnInvoice(db, invoiceId)): string[] {
  const short = agencyShortName(agencyName);
  // One expenses query for the whole invoice (was one per job: 46 of 61 ms on a 91-line invoice, qa/perf).
  const expenses = expensesOnInvoice(db, invoiceId);
  return jobs.flatMap((job) => {
    if (!job.ruleSnapshot || !job.billing?.billable) return [];
    const s = explainJob(toJobInput(job, expenses.get(job.id) ?? []), job.ruleSnapshot, job.billing, { agencyName: short }).sentence;
    return s ? [s] : [];
  });
}

// ---------------------------------------------------------------- S-12 / S-15 detail

export interface CutView {
  lineId: number;
  /** "Nov 9 · Medical · No-show". */
  title: string;
  amountCents: number;
  labels: string[];
}

export interface PaymentView {
  id: number;
  date: string;
  method: string;
  reference: string | null;
  amountCents: number;
}

/** S-15 "N of M jobs entered in the portal": `pendingJobIds` are the jobs "Mark all as entered" would stamp. */
export interface PortalProgress {
  entered: number;
  total: number;
  pendingJobIds: number[];
}

export function portalProgress(jobs: readonly Pick<Job, 'id' | 'portalEnteredOn'>[]): PortalProgress {
  const pendingJobIds = jobs.filter((j) => j.portalEnteredOn === null).map((j) => j.id);
  return { entered: jobs.length - pendingJobIds.length, total: jobs.length, pendingJobIds };
}

export interface InvoiceDetailModel {
  id: number;
  recon: boolean;
  agency: Agency;
  /** Short name for sentences ("Lakeside"). */
  agencyShort: string;
  rules: RateProfile;
  status: InvoiceDisplayStatus;
  /** Stored status. */
  stored: InvoiceWithPaid['status'];
  /** "LKS-101", "LKS-101-R1"; null for a never-finalized Draft and a portal period. */
  number: string | null;
  /** What the next Finalize gives ("LKS-101"), for a Draft never numbered. */
  nextNumber: string | null;
  /** Number shown in titles and dialogs: the number, else "Draft". */
  label: string;
  /** What a Reopen of this Sent invoice turns it into ("LKS-101-R1"); null when Reopen keeps the number. */
  reopenNumber: string | null;
  periodLabel: string;
  periodShort: string;
  periodStart: LocalDate;
  periodEnd: LocalDate;
  jobsCount: number;
  /** Sum of service hours (portal summary). */
  serviceMinutes: number;
  /** S-15: how many of the period's jobs are entered in the agency portal; null for an invoice. */
  portal: PortalProgress | null;
  lines: LineView[];
  groups: LineGroupView[];
  totalCents: number;
  payments: PaymentView[];
  paidCents: number;
  outstandingCents: number;
  /** "Possible cuts" (§3.9) — when a payment left a gap. */
  cuts: CutView[];
  shortfallCents: number;
  explanation: { auto: string[]; lines: string[]; edited: boolean; include: boolean };
  note: string | null;
  issuedOn: LocalDate | null;
  dueOn: LocalDate | null;
  submittedOn: LocalDate | null;
  portalRef: string | null;
  netDays: number;
  /** How the agency pays (the Due date rule) and its short text: "Net 30", "15th & last day", "Weekly, Fri". */
  paySchedule: PaySchedule;
  termsText: string;
  /** Earliest agency deadline to submit this unsent invoice's jobs; null = no window, or already sent. */
  deadline: SubmitDeadline | null;
  overdueDays: number;
  closedShortCents: number;
  pdfPath: string | null;
  /** Lines and jobs can change (stored Draft). */
  editable: boolean;
  /** Mark as sent / submitted done (Sent, Submitted, Closed short). */
  sent: boolean;
  canReopen: boolean;
  canRecordPayment: boolean;
  canCloseShort: boolean;
  /** The period isn't over yet: Finalize asks first (S-12 "Finalize now?"). */
  periodOpen: boolean;
}

const METHOD_KEYS = ['direct_deposit', 'check', 'zelle', 'paypal', 'other'] as const;

export function methodLabel(method: Payment['method']): string {
  return t(`invoices:methods.${(METHOD_KEYS as readonly string[]).includes(method) ? method : 'other'}` as const);
}

export function invoiceDetail(db: AppDb, id: number, today: LocalDate): InvoiceDetailModel | null {
  const inv = getInvoiceWithPaid(db, id);
  if (!inv) return null;
  const agency = getAgency(db, inv.agencyId);
  if (!agency) return null;
  const rules = getRateProfile(db, agency.id);
  const status = displayStatus(inv, today);
  const recon = inv.kind === 'reconciliation';
  const number = recon ? null : displayNumber(inv);
  const jobs = jobsOnInvoice(db, id);
  const lines = buildLineViews(db, id, jobs);
  const jobsCount = jobs.length;
  const pays = listPayments(db, id);
  const outstandingCents = outstandingOf(inv);
  const closedShortCents = inv.status === 'closed_short' ? (inv.closedShortCents ?? 0) : 0;
  const shortfallCents = inv.paidCents > 0 ? outstandingCents || closedShortCents : 0;
  const lineById = new Map(lines.map((l) => [l.id, l]));
  const cuts = suggestCuts(
    lines.map((l) => ({ key: l.id, amountCents: l.amountCents, tags: l.tagKeys })),
    shortfallCents,
  ).map((c) => {
    const l = lineById.get(c.key)!;
    const labels = c.reason === 'matches_shortfall' ? [t('invoices:cuts.matches')] : [];
    if (isOftenDisputed(l.tagKeys)) labels.push(t('invoices:cuts.disputed'));
    const outcome = l.tagKeys.includes('no_show')
      ? ` · ${t('invoices:lines.noShow')}`
      : l.tagKeys.includes('late_cancel')
        ? ` · ${t('invoices:lines.lateCancelShort')}`
        : '';
    return { lineId: c.key, title: `${l.title} · ${l.kind}${outcome}`, amountCents: c.amountCents, labels };
  });
  const auto = recon ? [] : autoExplanation(db, id, agency.name, jobs);
  const edited = inv.explanation !== null;
  const explanationLines = edited ? (inv.explanation ?? '').split('\n').filter((s) => s.trim()) : auto;
  const sent = inv.status === 'sent' || inv.status === 'submitted' || inv.status === 'closed_short';
  const nextNumber = !recon && !inv.number ? `${rules.billing.prefix}${rules.billing.nextNumber}` : null;
  return {
    id,
    recon,
    agency,
    agencyShort: agencyShortName(agency.name),
    rules,
    status,
    stored: inv.status,
    number,
    nextNumber,
    label: number ?? t('invoices:common.draft'),
    reopenNumber: !recon && inv.number && inv.status === 'sent' ? displayNumber({ number: inv.number, revision: inv.revision + 1 }) : null,
    periodLabel: periodLong(inv.periodStart, inv.periodEnd),
    periodShort: periodShort(inv.periodStart, inv.periodEnd),
    periodStart: inv.periodStart,
    periodEnd: inv.periodEnd,
    jobsCount,
    serviceMinutes: lines.filter((l) => l.group === 'service').reduce((s, l) => s + l.minutes, 0),
    portal: recon ? portalProgress(jobs) : null,
    lines,
    groups: groupLines(lines),
    totalCents: inv.totalCents,
    payments: pays.map((p) => ({
      id: p.id,
      date: formatDayDate(p.receivedOn),
      method: methodLabel(p.method),
      reference: p.reference,
      amountCents: p.amountCents,
    })),
    paidCents: inv.paidCents,
    outstandingCents,
    cuts,
    shortfallCents,
    explanation: { auto, lines: explanationLines, edited, include: inv.includeExplanation },
    note: inv.note,
    issuedOn: inv.issuedOn,
    dueOn: inv.dueOn,
    submittedOn: inv.submittedOn,
    portalRef: inv.portalRef,
    netDays: rules.billing.netDays,
    paySchedule: rules.billing.paySchedule,
    termsText: payTermsShort(rules.billing.netDays, rules.billing.paySchedule),
    deadline: sent ? null : invoiceDeadline(db, id, rules.billing.submitWithinDays, today),
    overdueDays: status === 'overdue' && inv.dueOn ? daysOverdue(inv.dueOn, today) : 0,
    closedShortCents,
    pdfPath: inv.pdfPath,
    editable: inv.status === 'draft',
    sent,
    canReopen: inv.status === 'finalized' || inv.status === 'sent' || inv.status === 'submitted',
    canRecordPayment: (inv.status === 'sent' || inv.status === 'submitted') && outstandingCents > 0,
    canCloseShort: (inv.status === 'sent' || inv.status === 'submitted') && outstandingCents > 0 && inv.paidCents > 0,
    periodOpen: today <= inv.periodEnd,
  };
}

/** S-15 "Copy summary": plain text to paste into the agency's portal (dates, job #, hours, amounts — no names). */
export function portalSummary(m: InvoiceDetailModel): string {
  const head = `${m.agency.name} — ${m.periodLabel}`;
  const rows = m.lines.map((l) => {
    const parts = [l.title, l.jobNo ? `#${l.jobNo}` : null, l.kind, l.group === 'service' ? formatHours(l.minutes) : l.pdfQty || null, formatUsd(l.amountCents)];
    return parts.filter(Boolean).join(' · ');
  });
  const total = t('invoices:s15.summaryTotal', {
    jobs: t('invoices:common.jobs', { count: m.jobsCount }),
    hours: formatHours(m.serviceMinutes),
    amount: formatUsd(m.totalCents),
  });
  return [head, ...rows, total].join('\n');
}

/** "Wed, Dec 16" helper re-exported for screens. */
export { formatDayDate };
