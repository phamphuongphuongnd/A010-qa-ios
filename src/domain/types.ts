/**
 * Shared contract between the billing engine (1B, src/domain/**) and the database (1C, src/db/**) — written by 1A so
 * both sessions can work in parallel. Terms follow CONTEXT.md; rules follow product.md §3.
 *
 * Changing a type here is a coordinator decision: a session that needs a change reports it (SendMessage) instead of
 * editing, unless it only ADDS an optional field. 1C stores `RateProfile` as JSON (validated with zod) and `JobInput`
 * fields as columns; 1B computes `JobBilling` from them. All money in integer cents, all durations in integer minutes,
 * distances in integer tenths of a mile.
 */

export type Cents = number;
export type Minutes = number;
/** Tenths of a mile (12.5 mi = 125). */
export type MileTenths = number;

/**
 * Local wall-clock time, `YYYY-MM-DDTHH:mm` (no zone, no seconds). Jobs happen where the interpreter is; weekends,
 * holidays and after-hours windows are wall-clock rules, so the engine never converts zones.
 */
export type LocalDateTime = string;
/** Local calendar date, `YYYY-MM-DD`. */
export type LocalDate = string;

export const ASSIGNMENT_TYPES = ['medical', 'legal', 'educational', 'community', 'vri', 'other'] as const;
export type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

export const SURCHARGE_KINDS = ['after_hours', 'weekend_holiday', 'short_notice'] as const;
export type SurchargeKind = (typeof SURCHARGE_KINDS)[number];

/** Per-hour amount added to the hourly, or a percent of the rate (product.md §3.2: percents add, never compound). */
export type SurchargeAmount = { unit: 'per_hour'; cents: Cents } | { unit: 'percent'; percent: number };

export type AfterHoursRule = {
  enabled: boolean;
  amount: SurchargeAmount;
  /** Window start / end as minutes after midnight (18:00 = 1080). from > to = window crosses midnight. */
  fromMinute: number;
  toMinute: number;
  /** whole_job: whole job when it STARTS in the window · hours_in_window: only minutes inside it (§3.4). */
  appliesTo: 'whole_job' | 'hours_in_window';
};

export type WeekendHolidayRule = { enabled: boolean; amount: SurchargeAmount };

export type ShortNoticeRule = {
  enabled: boolean;
  amount: SurchargeAmount;
  /** Auto-on when booked start − offered at < this many hours. */
  underHours: number;
};

/** One Cancellation tier: notice of at least `minNoticeHours` pays `percent` of booked hours (§3.5). */
export type CancellationTier = { minNoticeHours: number; percent: number };

export type BillingCycle =
  | { kind: 'per_job' }
  /** 0 = Sunday … 6 = Saturday. */
  | { kind: 'weekly'; weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6 }
  /** Two-week periods counted from `anchorDate` (a period start). */
  | { kind: 'biweekly'; anchorDate: LocalDate }
  /** 1st–15th and 16th–end of month. */
  | { kind: 'semi_monthly' }
  | { kind: 'monthly' };

/**
 * When the agency pays an invoice (sets the Due date): 'net' = issue date + `netDays` (default); 'twice_monthly' = the agency pays on
 * the 15th and the last day of the month by the date it received the invoice (1st–15th → last day of the month, 16th–end → the 15th
 * of the next); 'weekly' = on `weekday` (0 = Sunday … 6) of the week after it received the invoice. Used from 2026-12-04.
 */
export type PaySchedule = { kind: 'net' } | { kind: 'twice_monthly' } | { kind: 'weekly'; weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6 };

/** An Agency's full pay rules (CONTEXT.md "Rate profile"). Stored as versioned JSON; copied into a Job as its Rule snapshot. */
export type RateProfile = {
  version: 1;
  baseRateCents: Cents;
  /** Overrides of the base rate by assignment type; missing = base rate. */
  typeRatesCents: Partial<Record<AssignmentType, Cents>>;
  /** Replaces the hourly of a Team job; null = same as a solo job. */
  teamRateCents: Cents | null;
  minimumMinutes: Minutes;
  /** Minimum for a VRI (remote) job; null = same as `minimumMinutes` (agencies that bill on-site and remote differently). */
  vriMinimumMinutes: Minutes | null;
  /** Rounding increment for Actual time: 0 = none. */
  roundingMinutes: 0 | 15 | 30 | 60;
  /** A completed job that ends before its Booked end: 'actual' bills the Actual time, 'booked' bills at least the Booked time (ADR 0001, amended 2026-12-04). */
  earlyFinish: 'actual' | 'booked';
  afterHours: AfterHoursRule;
  weekendHoliday: WeekendHolidayRule;
  shortNotice: ShortNoticeRule;
  /** Longest notice first; the last tier has minNoticeHours 0 (§3.5). */
  cancellationTiers: CancellationTier[];
  /** How notice is counted: 'calendar' = every hour, 'weekdays' = only Monday–Friday hours (agencies that count business days). */
  cancellationClock: 'calendar' | 'weekdays';
  noShowPercent: number;
  payTravelOnLateCancel: boolean;
  mileage: {
    enabled: boolean;
    /** Cents per mile, may carry one decimal (72.5 = $0.725/mi). */
    perMileCents: number;
    freeMiles: number;
    /** How miles are typed on a job; one_way is doubled before the free miles are taken off. */
    entry: 'round_trip' | 'one_way';
  };
  /** Paid travel time counts toward the Minimum: service minutes are raised only to Minimum − paid travel (agencies that bill "including travel"). */
  travelCountsTowardMinimum: boolean;
  travelTime: {
    enabled: boolean;
    /** Round trip minutes not paid. */
    freeMinutes: Minutes;
    /** Paid travel minutes are rounded up to this increment: 0 = none. */
    roundingMinutes: 0 | 15 | 30 | 60;
    pay: { unit: 'percent_of_rate'; percent: number } | { unit: 'per_hour'; cents: Cents };
  };
  /** Default of the "Agency reimburses" switch for Parking and Tolls expenses. */
  reimburseParkingTollsByDefault: boolean;
  billing: {
    cycle: BillingCycle;
    netDays: number;
    /** How the Due date is worked out; 'net' uses `netDays`. */
    paySchedule: PaySchedule;
    /** The agency's deadline to submit a job after it ends, in days (jobs not sent by then are paid late or never); null = none. */
    submitWithinDays: number | null;
    /** Invoice number prefix, e.g. "LKS-"; unused for a portal agency. */
    prefix: string;
    /** Number the next finalized invoice gets. */
    nextNumber: number;
    defaultNote: string;
    remindAtPeriodEnd: boolean;
  };
};

export const EXPENSE_KINDS = ['parking', 'tolls', 'meals', 'transit', 'other'] as const;
export type ExpenseKind = (typeof EXPENSE_KINDS)[number];

export type ExpenseInput = { kind: ExpenseKind; amountCents: Cents; reimbursable: boolean; note?: string };

export type JobOutcome =
  | { kind: 'completed'; actualStart: LocalDateTime; actualEnd: LocalDateTime }
  | { kind: 'cancelled'; noticeAt: LocalDateTime }
  | { kind: 'no_show' };

/** What the engine needs to bill one closed Agency job (an Upcoming job is billed as `completed` at booked times for "Estimated"). */
export type JobInput = {
  type: AssignmentType;
  team: boolean;
  bookedStart: LocalDateTime;
  /** May be earlier than bookedStart → ends next day (§3.1). */
  bookedEnd: LocalDateTime;
  offeredAt: LocalDateTime | null;
  outcome: JobOutcome;
  milesTenths: MileTenths;
  travelMinutes: Minutes;
  /** Per-job override of an automatic surcharge (§3.4 chips). Missing = Auto. */
  surchargeOverrides: Partial<Record<SurchargeKind, 'on' | 'off'>>;
  expenses: ExpenseInput[];
  /** Negotiated hourly for this job only: replaces the type / team / base rate (Surcharges still add to it). Missing / null = the agency's rates. */
  rateOverrideCents?: Cents | null;
  /** Negotiated flat fee for the service (performance jobs): replaces hours × rate and Surcharges; a cancellation / no-show pays its percent of it. */
  flatFeeCents?: Cents | null;
  /** Unpaid break taken off the Actual time before rounding (completed jobs). Missing = 0. */
  unpaidBreakMinutes?: Minutes;
};

export type LineGroup = 'service' | 'travel' | 'expense';

export type LineTag =
  | 'minimum'
  | 'booked_time'
  | 'flat_rate'
  | 'rate_override'
  | 'rounded'
  | 'team'
  | 'after_hours'
  | 'weekend_holiday'
  | 'short_notice'
  | 'late_cancel'
  | 'no_show'
  | 'mileage'
  | 'travel_time'
  | 'earlier_period';

/** One invoice line produced for a job (an invoice may add `earlier_period` when the job's own period was already sent). */
export type BilledLine = {
  group: LineGroup;
  /** Service / travel-time minutes billed on this line (service + travel time). */
  minutes?: Minutes;
  /** Hourly (service, travel time) or per-mile (mileage) rate in cents. */
  rateCents?: number;
  /** Paid miles on a mileage line. */
  milesTenths?: MileTenths;
  expenseKind?: ExpenseKind;
  amountCents: Cents;
  tags: LineTag[];
};

/** Result of billing one job — stored on the job when it is closed (with the Rule snapshot). */
export type JobBilling = {
  /** false for a cancellation in a 0% tier: the job never reaches an invoice. */
  billable: boolean;
  billableMinutes: Minutes;
  lines: BilledLine[];
  totalCents: Cents;
  /** Surcharges in effect after Auto rules and per-job overrides, with whether each came from Auto or the user. */
  surcharges: { kind: SurchargeKind; source: 'auto' | 'user' }[];
};
