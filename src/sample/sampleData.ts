/**
 * "Explore with sample data" (product.md §8) — also the expected results of the tests. Test clock: Wed Dec 2, 2026
 * 10:00 AM. Times are wall clock (`LocalDateTime`); booked times of history jobs and the job numbers not given in §8 are
 * chosen here (history jobs: 9:00 AM start, actual = booked).
 */
import type { AssignmentType, ExpenseInput, JobOutcome, LocalDate, LocalDateTime, RateProfile } from '@/domain/types';

import type { BusinessInfo } from '@/db/repos/settings';

export const SAMPLE_TODAY: LocalDate = '2026-12-02';
export const SAMPLE_NOW: LocalDateTime = '2026-12-02T10:00';

export type SampleAgencyKey = 'lakeside' | 'metro' | 'bridge';

const noSurcharge = { unit: 'per_hour' as const, cents: 0 };

export const SAMPLE_AGENCIES: Record<SampleAgencyKey, { name: string; color: string; isPortal: boolean; billingEmail: string | null; rules: RateProfile }> = {
  lakeside: {
    name: 'Lakeside Interpreting',
    color: 'blue',
    isPortal: false,
    billingEmail: 'billing@lakeside-interpreting.example',
    rules: {
      version: 1,
      baseRateCents: 5500,
      typeRatesCents: { medical: 6000, legal: 7000 },
      teamRateCents: 5000,
      minimumMinutes: 120,
      vriMinimumMinutes: null,
      roundingMinutes: 15,
      earlyFinish: 'actual',
      afterHours: { enabled: true, amount: { unit: 'per_hour', cents: 1000 }, fromMinute: 18 * 60, toMinute: 7 * 60, appliesTo: 'whole_job' },
      weekendHoliday: { enabled: true, amount: { unit: 'per_hour', cents: 1000 } },
      shortNotice: { enabled: true, amount: { unit: 'per_hour', cents: 1500 }, underHours: 24 },
      cancellationTiers: [
        { minNoticeHours: 48, percent: 0 },
        { minNoticeHours: 24, percent: 50 },
        { minNoticeHours: 0, percent: 100 },
      ],
      cancellationClock: 'calendar',
      noShowPercent: 100,
      payTravelOnLateCancel: false,
      mileage: { enabled: true, perMileCents: 70, freeMiles: 20, entry: 'round_trip' },
      travelCountsTowardMinimum: false,
      travelTime: { enabled: false, freeMinutes: 0, roundingMinutes: 0, pay: { unit: 'percent_of_rate', percent: 50 } },
      reimburseParkingTollsByDefault: true,
      billing: {
        cycle: { kind: 'biweekly', anchorDate: '2026-11-02' },
        netDays: 30,
        paySchedule: { kind: 'net' },
        submitWithinDays: null,
        prefix: 'LKS-',
        nextNumber: 101,
        defaultNote: 'Please reference job numbers when paying.',
        remindAtPeriodEnd: true,
      },
    },
  },
  metro: {
    name: 'Metro Legal Language Services',
    color: 'purple',
    isPortal: false,
    billingEmail: 'ap@metrolegal.example',
    rules: {
      version: 1,
      baseRateCents: 7500,
      typeRatesCents: { legal: 8500 },
      teamRateCents: 7500,
      minimumMinutes: 120,
      vriMinimumMinutes: null,
      roundingMinutes: 30,
      earlyFinish: 'actual',
      afterHours: { enabled: true, amount: { unit: 'percent', percent: 25 }, fromMinute: 18 * 60, toMinute: 8 * 60, appliesTo: 'hours_in_window' },
      weekendHoliday: { enabled: true, amount: { unit: 'percent', percent: 25 } },
      shortNotice: { enabled: false, amount: noSurcharge, underHours: 24 },
      cancellationTiers: [
        { minNoticeHours: 72, percent: 0 },
        { minNoticeHours: 0, percent: 100 },
      ],
      cancellationClock: 'calendar',
      noShowPercent: 100,
      payTravelOnLateCancel: false,
      mileage: { enabled: true, perMileCents: 70, freeMiles: 0, entry: 'round_trip' },
      travelCountsTowardMinimum: false,
      travelTime: { enabled: true, freeMinutes: 60, roundingMinutes: 0, pay: { unit: 'percent_of_rate', percent: 50 } },
      reimburseParkingTollsByDefault: false,
      billing: { cycle: { kind: 'monthly' }, netDays: 15, paySchedule: { kind: 'net' }, submitWithinDays: null, prefix: 'MLLS-', nextNumber: 7, defaultNote: '', remindAtPeriodEnd: true },
    },
  },
  bridge: {
    name: 'Bridge Access Network',
    color: 'orange',
    isPortal: true,
    billingEmail: null,
    rules: {
      version: 1,
      baseRateCents: 4800,
      typeRatesCents: { educational: 4500 },
      teamRateCents: null,
      minimumMinutes: 60,
      vriMinimumMinutes: null,
      roundingMinutes: 15,
      earlyFinish: 'actual',
      afterHours: { enabled: false, amount: noSurcharge, fromMinute: 18 * 60, toMinute: 7 * 60, appliesTo: 'whole_job' },
      weekendHoliday: { enabled: false, amount: noSurcharge },
      shortNotice: { enabled: false, amount: noSurcharge, underHours: 24 },
      cancellationTiers: [
        { minNoticeHours: 24, percent: 0 },
        { minNoticeHours: 0, percent: 100 },
      ],
      cancellationClock: 'calendar',
      noShowPercent: 100,
      payTravelOnLateCancel: false,
      mileage: { enabled: false, perMileCents: 70, freeMiles: 0, entry: 'round_trip' },
      travelCountsTowardMinimum: false,
      travelTime: { enabled: false, freeMinutes: 0, roundingMinutes: 0, pay: { unit: 'percent_of_rate', percent: 50 } },
      reimburseParkingTollsByDefault: false,
      billing: { cycle: { kind: 'semi_monthly' }, netDays: 30, paySchedule: { kind: 'net' }, submitWithinDays: null, prefix: '', nextNumber: 1, defaultNote: '', remindAtPeriodEnd: true },
    },
  },
};

export const SAMPLE_W2 = { name: 'SignLink VRS', color: 'gray', wageCents: 3200 };

/** A §8.2 job closed through the billing engine. `expectCents` = the §8.2 total ('not_billable' for L6). */
export interface SampleJob {
  key: string;
  agency: SampleAgencyKey;
  type: AssignmentType;
  team?: boolean;
  bookedStart: LocalDateTime;
  bookedEnd: LocalDateTime;
  outcome: JobOutcome;
  milesTenths?: number;
  travelMin?: number;
  expenses?: ExpenseInput[];
  expectCents: number | 'not_billable';
}

const done = (start: LocalDateTime, end: LocalDateTime): JobOutcome => ({ kind: 'completed', actualStart: start, actualEnd: end });

export const SAMPLE_JOBS: SampleJob[] = [
  { key: 'L1', agency: 'lakeside', type: 'medical', bookedStart: '2026-11-17T09:00', bookedEnd: '2026-11-17T10:00', outcome: done('2026-11-17T09:00', '2026-11-17T10:10'), milesTenths: 120, expectCents: 12000 },
  {
    key: 'L2',
    agency: 'lakeside',
    type: 'legal',
    team: true,
    bookedStart: '2026-11-18T13:00',
    bookedEnd: '2026-11-18T16:00',
    outcome: done('2026-11-18T13:00', '2026-11-18T16:20'),
    milesTenths: 340,
    expenses: [{ kind: 'parking', amountCents: 1200, reimbursable: true }],
    expectCents: 19680,
  },
  { key: 'L3', agency: 'lakeside', type: 'community', bookedStart: '2026-11-21T10:00', bookedEnd: '2026-11-21T12:00', outcome: done('2026-11-21T10:00', '2026-11-21T12:00'), milesTenths: 180, expectCents: 13000 },
  { key: 'L4', agency: 'lakeside', type: 'medical', bookedStart: '2026-11-24T18:30', bookedEnd: '2026-11-24T20:00', outcome: done('2026-11-24T18:30', '2026-11-24T20:05'), milesTenths: 260, expectCents: 14420 },
  { key: 'L5', agency: 'lakeside', type: 'medical', bookedStart: '2026-11-25T09:00', bookedEnd: '2026-11-25T11:00', outcome: { kind: 'cancelled', noticeAt: '2026-11-24T15:00' }, expectCents: 12000 },
  { key: 'L6', agency: 'lakeside', type: 'community', bookedStart: '2026-11-27T10:00', bookedEnd: '2026-11-27T12:00', outcome: { kind: 'cancelled', noticeAt: '2026-11-25T10:00' }, expectCents: 'not_billable' },
  { key: 'L7', agency: 'lakeside', type: 'medical', bookedStart: '2026-11-23T14:00', bookedEnd: '2026-11-23T15:00', outcome: { kind: 'no_show' }, milesTenths: 300, expectCents: 12700 },
  { key: 'L8', agency: 'lakeside', type: 'medical', bookedStart: '2026-11-26T08:00', bookedEnd: '2026-11-26T10:00', outcome: done('2026-11-26T08:00', '2026-11-26T09:45'), milesTenths: 200, expectCents: 14000 },
  {
    key: 'M1',
    agency: 'metro',
    type: 'legal',
    bookedStart: '2026-11-04T09:00',
    bookedEnd: '2026-11-04T11:00',
    outcome: done('2026-11-04T09:00', '2026-11-04T11:40'),
    milesTenths: 220,
    travelMin: 80,
    expenses: [{ kind: 'parking', amountCents: 1800, reimbursable: false }],
    expectCents: 28457,
  },
  { key: 'M2', agency: 'metro', type: 'legal', team: true, bookedStart: '2026-11-12T13:00', bookedEnd: '2026-11-12T15:00', outcome: done('2026-11-12T13:00', '2026-11-12T14:10'), milesTenths: 220, travelMin: 80, expectCents: 17790 },
  { key: 'M3', agency: 'metro', type: 'legal', bookedStart: '2026-11-19T16:00', bookedEnd: '2026-11-19T19:00', outcome: done('2026-11-19T16:00', '2026-11-19T19:15'), milesTenths: 220, travelMin: 80, expectCents: 35895 },
  { key: 'M4', agency: 'metro', type: 'legal', bookedStart: '2026-11-24T09:00', bookedEnd: '2026-11-24T12:00', outcome: { kind: 'cancelled', noticeAt: '2026-11-22T10:00' }, expectCents: 25500 },
  { key: 'M5', agency: 'metro', type: 'legal', bookedStart: '2026-12-01T09:00', bookedEnd: '2026-12-01T11:00', outcome: done('2026-12-01T09:00', '2026-12-01T11:00'), milesTenths: 220, travelMin: 80, expectCents: 19957 },
  { key: 'B1', agency: 'bridge', type: 'educational', bookedStart: '2026-11-16T08:00', bookedEnd: '2026-11-16T09:00', outcome: done('2026-11-16T08:00', '2026-11-16T09:20'), expectCents: 6750 },
  { key: 'B2', agency: 'bridge', type: 'educational', bookedStart: '2026-11-18T08:00', bookedEnd: '2026-11-18T09:00', outcome: done('2026-11-18T08:00', '2026-11-18T08:50'), expectCents: 4500 },
  { key: 'B3', agency: 'bridge', type: 'community', bookedStart: '2026-11-20T15:00', bookedEnd: '2026-11-20T17:00', outcome: done('2026-11-20T15:00', '2026-11-20T17:00'), expectCents: 9600 },
  { key: 'B4', agency: 'bridge', type: 'educational', bookedStart: '2026-11-30T08:00', bookedEnd: '2026-11-30T10:00', outcome: { kind: 'cancelled', noticeAt: '2026-11-29T20:00' }, expectCents: 9000 },
];

/** W1–W3 (SignLink, completed as booked, 4 h × $32 = $128.00 each). */
export const SAMPLE_W2_JOBS: { bookedStart: LocalDateTime; bookedEnd: LocalDateTime }[] = [
  { bookedStart: '2026-11-22T18:00', bookedEnd: '2026-11-22T22:00' },
  { bookedStart: '2026-11-28T08:00', bookedEnd: '2026-11-28T12:00' },
  { bookedStart: '2026-11-29T08:00', bookedEnd: '2026-11-29T12:00' },
];

/** Not closed yet (§8.2 last bullet). */
export const SAMPLE_OPEN_JOBS: { payer: SampleAgencyKey | 'w2'; type: AssignmentType; bookedStart: LocalDateTime; bookedEnd: LocalDateTime; jobNo?: string }[] = [
  { payer: 'lakeside', type: 'community', bookedStart: '2026-12-01T10:00', bookedEnd: '2026-12-01T12:00', jobNo: 'LKS-55790' },
  { payer: 'bridge', type: 'educational', bookedStart: '2026-12-02T08:00', bookedEnd: '2026-12-02T09:00' },
  { payer: 'lakeside', type: 'medical', bookedStart: '2026-12-02T13:00', bookedEnd: '2026-12-02T15:00', jobNo: 'LKS-55821' },
  { payer: 'metro', type: 'legal', bookedStart: '2026-12-03T09:00', bookedEnd: '2026-12-03T12:00' },
  { payer: 'w2', type: 'vri', bookedStart: '2026-12-05T08:00', bookedEnd: '2026-12-05T12:00' },
];

/** A history job written with its billed line as-is (no engine). */
export interface HistoryJob {
  date: LocalDate;
  type: AssignmentType;
  minutes: number;
  rateCents: number;
  amountCents: number;
  team?: boolean;
  noShow?: boolean;
}

/** A history invoice / Reconciliation period with its status as of Dec 2, 2026. */
export interface HistoryInvoice {
  agency: SampleAgencyKey;
  periodStart: LocalDate;
  periodEnd: LocalDate;
  /** Base number; null for a Reconciliation period. */
  number: string | null;
  status: 'sent' | 'submitted';
  /** Issue date (invoice) or submitted date (reconciliation). */
  on: LocalDate;
  dueOn: LocalDate;
  totalCents: number;
  jobs: HistoryJob[];
  payments: { receivedOn: LocalDate; amountCents: number }[];
}

export const SAMPLE_HISTORY: HistoryInvoice[] = [
  {
    agency: 'lakeside',
    periodStart: '2026-11-02',
    periodEnd: '2026-11-15',
    number: 'LKS-100',
    status: 'sent',
    on: '2026-11-16',
    dueOn: '2026-12-16',
    totalCents: 84750,
    jobs: [
      { date: '2026-11-03', type: 'medical', minutes: 120, rateCents: 6000, amountCents: 12000 },
      { date: '2026-11-05', type: 'legal', minutes: 180, rateCents: 7000, amountCents: 21000 },
      { date: '2026-11-09', type: 'medical', minutes: 120, rateCents: 6000, amountCents: 12000, noShow: true },
      { date: '2026-11-10', type: 'community', minutes: 150, rateCents: 5500, amountCents: 13750 },
      { date: '2026-11-12', type: 'medical', minutes: 180, rateCents: 5000, amountCents: 15000, team: true },
      { date: '2026-11-13', type: 'educational', minutes: 120, rateCents: 5500, amountCents: 11000 },
    ],
    payments: [{ receivedOn: '2026-11-28', amountCents: 72750 }],
  },
  {
    agency: 'metro',
    periodStart: '2026-10-01',
    periodEnd: '2026-10-31',
    number: 'MLLS-6',
    status: 'sent',
    on: '2026-11-01',
    dueOn: '2026-11-16',
    totalCents: 63750,
    jobs: [
      { date: '2026-10-07', type: 'legal', minutes: 180, rateCents: 8500, amountCents: 25500 },
      { date: '2026-10-15', type: 'legal', minutes: 120, rateCents: 8500, amountCents: 17000 },
      { date: '2026-10-22', type: 'legal', minutes: 150, rateCents: 8500, amountCents: 21250 },
    ],
    payments: [],
  },
  {
    agency: 'bridge',
    periodStart: '2026-11-01',
    periodEnd: '2026-11-15',
    number: null,
    status: 'submitted',
    on: '2026-11-16',
    dueOn: '2026-12-16',
    totalCents: 21000,
    jobs: [
      { date: '2026-11-04', type: 'educational', minutes: 120, rateCents: 4500, amountCents: 9000 },
      { date: '2026-11-09', type: 'community', minutes: 150, rateCents: 4800, amountCents: 12000 },
    ],
    payments: [{ receivedOn: '2026-11-30', amountCents: 21000 }],
  },
];

/** Bridge Nov 16–30 is submitted on Dec 1 after B1–B4 are closed. */
export const SAMPLE_SUBMITTED_RECON = { agency: 'bridge' as const, periodStart: '2026-11-16', submittedOn: '2026-12-01' };

export const SAMPLE_BUSINESS: BusinessInfo = {
  yourName: 'Alex Rivera',
  businessName: 'Rivera Interpreting LLC',
  credentials: 'NIC, RID #00000',
  address: '',
  email: '',
  phone: '',
  ein: '',
  paymentInstructions: '',
  invoiceFooter: '',
};

export const SAMPLE_SET_ASIDE = { taxesPercent: 25, retirementPercent: 10 };

export const SAMPLE_CEU_CYCLE = { start: '2024-01-01', end: '2027-12-31', requiredTenths: 80, psRequiredTenths: 60 };

export const SAMPLE_CEUS: { title: string; provider: string | null; date: LocalDate; ceusTenths: number; category: 'PS' | 'GS' }[] = [
  { title: 'Ethics in Medical Settings', provider: 'RID-approved sponsor', date: '2026-10-14', ceusTenths: 6, category: 'PS' },
  { title: 'Legal Interpreting Foundations', provider: null, date: '2025-09-09', ceusTenths: 10, category: 'PS' },
  { title: 'Vicarious Trauma Workshop', provider: null, date: '2025-03-03', ceusTenths: 4, category: 'GS' },
];
