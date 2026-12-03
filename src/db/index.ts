/**
 * Data layer (product.md §7): SQLite via expo-sqlite + Drizzle. Money in integer cents, durations in minutes, miles in
 * tenths, job times `LocalDateTime` text. Repositories are synchronous and take the database first:
 * `const jobs = useLive(() => listJobs(db, { from, to }), [from, to], ['jobs'])` re-renders on writes.
 * Writes that bill or move money go through src/services (closeJob, finalizeInvoice…), not the raw repos.
 * Jest: import the repo files directly with `makeTestDb()` (this index opens the real database).
 * perf4: named re-exports only — Metro's inline requires make each a lazy getter, an `export *` loads its module (and
 * everything it imports) the first time the barrel is touched.
 */
export { db, DB_NAME } from './client';
export { ensureMigrated, assertSchema, REQUIRED_TABLES } from './migrate';
export { useLive, useTablesVersion, markTablesChanged, suspendLiveUpdates, type LiveTable } from './useLive';
export type { Agency, AppDb, CeuEntry, DbOrTx, Expense, Holiday, Invoice, InvoiceLine, Job, NewAgency, NewCeuEntry, NewExpense, NewInvoice, NewInvoiceLine, NewJob, NewPayment, NewW2Source, Patch, Payment, RateProfileRow, W2Source } from './types';
export { parseRateProfile, rateProfileSchema, defaultRateProfile, InvalidRateProfileError } from './rules';
export type { CeuCategory, InvoiceKind, InvoiceStoredStatus, JobStatus, PaymentMethod } from './schema';
export { agencyJobCount, archiveAgency, createAgency, deleteAgency, getAgency, getAgencyWithRules, getRateProfile, listAgencies, setRateProfile, updateAgency } from './repos/agencies';
export type { AgencyWithRules } from './repos/agencies';
export { archiveW2Source, createW2Source, deleteW2Source, getW2Source, listW2Sources, updateW2Source } from './repos/w2';
export { closedJobsBetween, countJobsOnInvoice, deleteJobRow, effectiveEnd, expensesOnInvoice, findJobByNumber, getJob, getJobWithExpenses, hasAnyJob, hasClosedJobs, insertJob, jobBillingsOnInvoice, jobsOnInvoice, lastMilesAt, listExpenses, listJobItems, listJobs, listNeedsClosing, listRecentJobItems, replaceExpenses, updateJobRow } from './repos/jobs';
export type { JobFilter, JobListItem, JobSummary, JobWithExpenses } from './repos/jobs';
export { deleteInvoiceRow, displayNumber, draftInvoices, getInvoice, getInvoiceWithPaid, insertInvoice, invoicesForPeriod, listInvoiceLines, listInvoices, paidCents, replaceInvoiceLines, setLineNote, updateInvoiceRow } from './repos/invoices';
export type { InvoiceFilter, InvoiceWithPaid } from './repos/invoices';
export { deletePaymentRow, getPayment, insertPayment, listPayments, paymentsReceivedBetween } from './repos/payments';
export type { ReceivedPayment } from './repos/payments';
export { createCeuEntry, deleteCeuEntry, getCeuEntry, listCeuEntries, updateCeuEntry } from './repos/ceu';
export { addHoliday, deleteHoliday, enabledHolidaySet, ensureFederalHolidays, listHolidays, setHolidayEnabled, usFederalHolidays } from './repos/holidays';
export { DEFAULT_SETTINGS, EMPTY_BUSINESS, getSetting, getSettings, updateSettings } from './repos/settings';
export type { AppSettings, BusinessInfo, CeuCycle, SetAsideSettings } from './repos/settings';
export { TABLES, TABLE_NAMES, countDataJson, deleteAllData, dumpAll, dumpJson, dumpTable, replaceAllData, replaceAllDataJson } from './repos/data';
export type { DataDump, DumpJsonOptions, TableName } from './repos/data';
