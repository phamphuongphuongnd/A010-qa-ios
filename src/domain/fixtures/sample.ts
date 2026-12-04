/**
 * product.md §8 sample data — the Rate profiles (§8.1) and Jobs (§8.2) with their expected totals. Used by the engine
 * tests and available to "Explore with sample data" (1C). Clock: Wed Dec 2, 2026 10:00 AM.
 */
import { usFederalHolidays } from '../profile';
import type { AssignmentType, Cents, ExpenseInput, JobInput, JobOutcome, LocalDate, LocalDateTime, RateProfile } from '../types';

export const SAMPLE_TODAY: LocalDate = '2026-12-02';
export const SAMPLE_NOW: LocalDateTime = '2026-12-02T10:00';
export const SAMPLE_HOLIDAYS: ReadonlySet<LocalDate> = new Set(usFederalHolidays(2026).map((h) => h.date));
export const SAMPLE_SET_ASIDE = { taxesPercent: 25, retirementPercent: 10 } as const;

export type SampleAgencyKey = 'lakeside' | 'metro' | 'bridge';

export const SAMPLE_AGENCIES: Record<SampleAgencyKey, { name: string; shortName: string; color: string; portal: boolean }> = {
  lakeside: { name: 'Lakeside Interpreting', shortName: 'Lakeside', color: 'blue', portal: false },
  metro: { name: 'Metro Legal Language Services', shortName: 'Metro', color: 'purple', portal: false },
  bridge: { name: 'Bridge Access Network', shortName: 'Bridge', color: 'orange', portal: true },
};

export const SAMPLE_W2 = { name: 'SignLink VRS', color: 'gray', wageCents: 3200 } as const;

const LAKESIDE: RateProfile = {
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
};

const METRO: RateProfile = {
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
  shortNotice: { enabled: false, amount: { unit: 'per_hour', cents: 1000 }, underHours: 24 },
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
};

const BRIDGE: RateProfile = {
  version: 1,
  baseRateCents: 4800,
  typeRatesCents: { educational: 4500 },
  teamRateCents: null,
  minimumMinutes: 60,
  vriMinimumMinutes: null,
  roundingMinutes: 15,
  earlyFinish: 'actual',
  afterHours: { enabled: false, amount: { unit: 'per_hour', cents: 1000 }, fromMinute: 18 * 60, toMinute: 7 * 60, appliesTo: 'whole_job' },
  weekendHoliday: { enabled: false, amount: { unit: 'per_hour', cents: 1000 } },
  shortNotice: { enabled: false, amount: { unit: 'per_hour', cents: 1000 }, underHours: 24 },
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
  billing: { cycle: { kind: 'semi_monthly' }, netDays: 30, paySchedule: { kind: 'net' }, submitWithinDays: null, prefix: 'BAN-', nextNumber: 1, defaultNote: '', remindAtPeriodEnd: true },
};

export const SAMPLE_PROFILES: Record<SampleAgencyKey, RateProfile> = { lakeside: LAKESIDE, metro: METRO, bridge: BRIDGE };

export type SampleJob = {
  id: string;
  agency: SampleAgencyKey;
  input: JobInput;
  /** §8.2 expected total; null = Not billable. */
  expectedCents: Cents | null;
};

type JobSpec = {
  date: LocalDate;
  from: string;
  to: string;
  type: AssignmentType;
  team?: boolean;
  outcome: 'on_time' | { actual: [string, string] } | { cancelledAt: LocalDateTime } | 'no_show';
  miles?: number;
  travel?: number;
  expenses?: ExpenseInput[];
};

/** Builds a JobInput from the §8.2 shorthand (times "HH:mm" on `date`). */
export function sampleJobInput(s: JobSpec): JobInput {
  const at = (t: string): LocalDateTime => `${s.date}T${t}`;
  let outcome: JobOutcome;
  if (s.outcome === 'on_time') outcome = { kind: 'completed', actualStart: at(s.from), actualEnd: at(s.to) };
  else if (s.outcome === 'no_show') outcome = { kind: 'no_show' };
  else if ('actual' in s.outcome) outcome = { kind: 'completed', actualStart: at(s.outcome.actual[0]), actualEnd: at(s.outcome.actual[1]) };
  else outcome = { kind: 'cancelled', noticeAt: s.outcome.cancelledAt };
  return {
    type: s.type,
    team: s.team ?? false,
    bookedStart: at(s.from),
    bookedEnd: at(s.to),
    offeredAt: null,
    outcome,
    milesTenths: Math.round((s.miles ?? 0) * 10),
    travelMinutes: s.travel ?? 0,
    surchargeOverrides: {},
    expenses: s.expenses ?? [],
  };
}

const job = (id: string, agency: SampleAgencyKey, expectedCents: Cents | null, spec: JobSpec): SampleJob => ({
  id,
  agency,
  input: sampleJobInput(spec),
  expectedCents,
});

/** §8.2 table, in order. */
export const SAMPLE_JOBS: SampleJob[] = [
  job('L1', 'lakeside', 12000, { date: '2026-11-17', from: '09:00', to: '10:00', type: 'medical', outcome: { actual: ['09:00', '10:10'] }, miles: 12 }),
  job('L2', 'lakeside', 19680, {
    date: '2026-11-18',
    from: '13:00',
    to: '16:00',
    type: 'legal',
    team: true,
    outcome: { actual: ['13:00', '16:20'] },
    miles: 34,
    expenses: [{ kind: 'parking', amountCents: 1200, reimbursable: true }],
  }),
  job('L3', 'lakeside', 13000, { date: '2026-11-21', from: '10:00', to: '12:00', type: 'community', outcome: 'on_time', miles: 18 }),
  job('L4', 'lakeside', 14420, { date: '2026-11-24', from: '18:30', to: '20:00', type: 'medical', outcome: { actual: ['18:30', '20:05'] }, miles: 26 }),
  job('L5', 'lakeside', 12000, { date: '2026-11-25', from: '09:00', to: '11:00', type: 'medical', outcome: { cancelledAt: '2026-11-24T15:00' } }),
  job('L6', 'lakeside', null, { date: '2026-11-27', from: '10:00', to: '12:00', type: 'community', outcome: { cancelledAt: '2026-11-25T10:00' } }),
  job('L7', 'lakeside', 12700, { date: '2026-11-23', from: '14:00', to: '15:00', type: 'medical', outcome: 'no_show', miles: 30 }),
  job('L8', 'lakeside', 14000, { date: '2026-11-26', from: '08:00', to: '10:00', type: 'medical', outcome: { actual: ['08:00', '09:45'] }, miles: 20 }),
  job('M1', 'metro', 28457, {
    date: '2026-11-04',
    from: '09:00',
    to: '11:00',
    type: 'legal',
    outcome: { actual: ['09:00', '11:40'] },
    miles: 22,
    travel: 80,
    expenses: [{ kind: 'parking', amountCents: 1800, reimbursable: false }],
  }),
  job('M2', 'metro', 17790, { date: '2026-11-12', from: '13:00', to: '15:00', type: 'legal', team: true, outcome: { actual: ['13:00', '14:10'] }, miles: 22, travel: 80 }),
  job('M3', 'metro', 35895, { date: '2026-11-19', from: '16:00', to: '19:00', type: 'legal', outcome: { actual: ['16:00', '19:15'] }, miles: 22, travel: 80 }),
  job('M4', 'metro', 25500, { date: '2026-11-24', from: '09:00', to: '12:00', type: 'legal', outcome: { cancelledAt: '2026-11-22T10:00' } }),
  job('M5', 'metro', 19957, { date: '2026-12-01', from: '09:00', to: '11:00', type: 'legal', outcome: 'on_time', miles: 22, travel: 80 }),
  job('B1', 'bridge', 6750, { date: '2026-11-16', from: '08:00', to: '09:00', type: 'educational', outcome: { actual: ['08:00', '09:20'] } }),
  job('B2', 'bridge', 4500, { date: '2026-11-18', from: '08:00', to: '09:00', type: 'educational', outcome: { actual: ['08:00', '08:50'] } }),
  job('B3', 'bridge', 9600, { date: '2026-11-20', from: '15:00', to: '17:00', type: 'community', outcome: 'on_time' }),
  job('B4', 'bridge', 9000, { date: '2026-11-30', from: '08:00', to: '10:00', type: 'educational', outcome: { cancelledAt: '2026-11-29T20:00' } }),
];

/** Older Jobs behind the past invoices (§8.2 "Job lịch sử"): 0 miles, worked as booked. */
export const SAMPLE_HISTORY_JOBS: SampleJob[] = [
  job('H-L1', 'lakeside', 12000, { date: '2026-11-03', from: '09:00', to: '11:00', type: 'medical', outcome: 'on_time' }),
  job('H-L2', 'lakeside', 21000, { date: '2026-11-05', from: '09:00', to: '12:00', type: 'legal', outcome: 'on_time' }),
  job('H-L3', 'lakeside', 12000, { date: '2026-11-09', from: '10:00', to: '12:00', type: 'medical', outcome: 'no_show' }),
  job('H-L4', 'lakeside', 13750, { date: '2026-11-10', from: '09:00', to: '11:30', type: 'community', outcome: 'on_time' }),
  job('H-L5', 'lakeside', 15000, { date: '2026-11-12', from: '13:00', to: '16:00', type: 'medical', team: true, outcome: 'on_time' }),
  job('H-L6', 'lakeside', 11000, { date: '2026-11-13', from: '09:00', to: '11:00', type: 'educational', outcome: 'on_time' }),
  job('H-M1', 'metro', 25500, { date: '2026-10-07', from: '09:00', to: '12:00', type: 'legal', outcome: 'on_time' }),
  job('H-M2', 'metro', 17000, { date: '2026-10-15', from: '09:00', to: '11:00', type: 'legal', outcome: 'on_time' }),
  job('H-M3', 'metro', 21250, { date: '2026-10-22', from: '09:00', to: '11:30', type: 'legal', outcome: 'on_time' }),
  job('H-B1', 'bridge', 9000, { date: '2026-11-04', from: '08:00', to: '10:00', type: 'educational', outcome: 'on_time' }),
  job('H-B2', 'bridge', 12000, { date: '2026-11-09', from: '13:00', to: '15:30', type: 'community', outcome: 'on_time' }),
];

/** W-2 shifts W1–W3 (SignLink VRS, $32.00/h). */
export const SAMPLE_W2_SHIFTS: { id: string; start: LocalDateTime; end: LocalDateTime; expectedCents: Cents }[] = [
  { id: 'W1', start: '2026-11-22T18:00', end: '2026-11-22T22:00', expectedCents: 12800 },
  { id: 'W2', start: '2026-11-28T08:00', end: '2026-11-28T12:00', expectedCents: 12800 },
  { id: 'W3', start: '2026-11-29T08:00', end: '2026-11-29T12:00', expectedCents: 12800 },
];

/** §8.3 invoices / reconciliation periods and their state on Dec 2. */
export type SampleInvoice = {
  key: string;
  agency: SampleAgencyKey;
  jobIds: string[];
  number: string | null;
  sentOn: LocalDate | null;
  payments: { receivedOn: LocalDate; amountCents: Cents; method: string }[];
  expectedTotalCents: Cents;
  expectedStatus: string;
};

export const SAMPLE_INVOICES: SampleInvoice[] = [
  {
    key: 'LKS-100',
    agency: 'lakeside',
    jobIds: ['H-L1', 'H-L2', 'H-L3', 'H-L4', 'H-L5', 'H-L6'],
    number: 'LKS-100',
    sentOn: '2026-11-16',
    payments: [{ receivedOn: '2026-11-28', amountCents: 72750, method: 'Direct deposit' }],
    expectedTotalCents: 84750,
    expectedStatus: 'partially_paid',
  },
  {
    key: 'lakeside-draft',
    agency: 'lakeside',
    jobIds: ['L1', 'L2', 'L3', 'L4', 'L5', 'L7', 'L8'],
    number: null,
    sentOn: null,
    payments: [],
    expectedTotalCents: 97800,
    expectedStatus: 'ready_to_send',
  },
  {
    key: 'MLLS-6',
    agency: 'metro',
    jobIds: ['H-M1', 'H-M2', 'H-M3'],
    number: 'MLLS-6',
    sentOn: '2026-11-01',
    payments: [],
    expectedTotalCents: 63750,
    expectedStatus: 'overdue',
  },
  {
    key: 'metro-nov',
    agency: 'metro',
    jobIds: ['M1', 'M2', 'M3', 'M4'],
    number: null,
    sentOn: null,
    payments: [],
    expectedTotalCents: 107642,
    expectedStatus: 'ready_to_send',
  },
  { key: 'metro-dec', agency: 'metro', jobIds: ['M5'], number: null, sentOn: null, payments: [], expectedTotalCents: 19957, expectedStatus: 'draft' },
  {
    key: 'bridge-nov-1',
    agency: 'bridge',
    jobIds: ['H-B1', 'H-B2'],
    number: null,
    sentOn: '2026-11-16',
    payments: [{ receivedOn: '2026-11-30', amountCents: 21000, method: 'Direct deposit' }],
    expectedTotalCents: 21000,
    expectedStatus: 'paid',
  },
  {
    key: 'bridge-nov-2',
    agency: 'bridge',
    jobIds: ['B1', 'B2', 'B3', 'B4'],
    number: null,
    sentOn: '2026-12-01',
    payments: [],
    expectedTotalCents: 29850,
    expectedStatus: 'submitted',
  },
];
