/**
 * Terpbook domain (1B): pure TypeScript billing engine, periods, set-aside and English explanations. See README.md.
 * perf4: named re-exports only (an `export *` is loaded eagerly at the first use of the barrel).
 */
export { ASSIGNMENT_TYPES, EXPENSE_KINDS, SURCHARGE_KINDS } from './types';
export type { AfterHoursRule, AssignmentType, BilledLine, BillingCycle, CancellationTier, Cents, ExpenseInput, ExpenseKind, JobBilling, JobInput, JobOutcome, LineGroup, LineTag, LocalDate, LocalDateTime, MileTenths, Minutes, RateProfile, ShortNoticeRule, SurchargeAmount, SurchargeKind, WeekendHolidayRule } from './types';
export { divCeil, divHalfUp, formatPercent, formatRate, formatUsd, formatUsdShort, percentBp } from './money';
export { MAX_JOB_MINUTES, MINUTES_PER_DAY, WEEKDAY_NAMES, addDays, dateOf, dayOfWeek, daysBetween, daysInMonth, endsNextDay, formatClock, formatDayDate, formatDuration, formatHours, formatLongDate, formatPeriod, formatShortDate, formatTimeRange, formatWindow, fromAbsMinutes, fromDayNumber, minuteOfDay, spanMinutes, toAbsMinutes, toDayNumber } from './time';
export { amountForMinutes, billJob, billingBasis, estimateJob, hourlyScaled, inWindow, isWeekendOrHoliday, jobRateCents, mileageLine, minimumFor, minutesInWindow, noticeMinutes, paidMinutes, paidTravelMinutes, payW2, roundTripTenths, roundUpMinutes, sortedTiers, surchargeAmount, surchargeStates, surchargeStatesFor, tierForNotice, travelApplies, travelHourlyScaled, travelTimeLine, typeRateCents, weekdayMinutesBetween } from './billing';
export type { BillingBasis, BillingContext, SurchargeState } from './billing';
export { CUT_REASON_LABEL, DEADLINE_WARN_DAYS, INVOICE_STATUSES, RECON_STATUSES, STATUS_LABEL, cycleText, daysOverdue, daysToDeadline, dueDate, invoiceNumber, invoiceStatus, isOftenDisputed, mondayOf, nextPeriod, outstandingCents, periodEnded, periodFor, reconStatus, submitDeadline, suggestCuts } from './periods';
export type { CutCandidate, CutReason, InvoiceState, InvoiceStatus, Period, ReconStatus } from './periods';
export { describeSetAside, receivedInPeriod, setAside, setAsidePeriod } from './setaside';
export type { ReceivedPayment, SetAsidePercents, SetAsideRange, SetAsideResult } from './setaside';
export { defaultPrefix, defaultRateProfile, defaultReimbursable, usFederalHolidays } from './profile';
export { ASSIGNMENT_TYPE_LABEL, EXPENSE_KIND_LABEL, SURCHARGE_LABEL, describeProfile, explainJob, formatMiles, minimumPhrase, outcomePreview, payTermsPhrase, payTermsShort, profileSummaryLine, surchargeAmountText, tierBand } from './text';
export type { ExplainRow, JobExplanation } from './text';
