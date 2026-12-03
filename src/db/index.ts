/**
 * Data layer (product.md §7): SQLite via expo-sqlite + Drizzle. Money in integer cents, durations in minutes, miles in
 * tenths, job times `LocalDateTime` text. Repositories are synchronous and take the database first:
 * `const jobs = useLive(() => listJobs(db, { from, to }), [from, to], ['jobs'])` re-renders on writes.
 * Writes that bill or move money go through src/services (closeJob, finalizeInvoice…), not the raw repos.
 * Jest: import the repo files directly with `makeTestDb()` (this index opens the real database).
 */
export { db, DB_NAME } from './client';
export { ensureMigrated, assertSchema, REQUIRED_TABLES } from './migrate';
export { useLive, useTablesVersion, markTablesChanged, suspendLiveUpdates, type LiveTable } from './useLive';
export * from './types';
export { parseRateProfile, rateProfileSchema, defaultRateProfile, InvalidRateProfileError } from './rules';
export type { CeuCategory, InvoiceKind, InvoiceStoredStatus, JobStatus, PaymentMethod } from './schema';
export * from './repos/agencies';
export * from './repos/w2';
export * from './repos/jobs';
export * from './repos/invoices';
export * from './repos/payments';
export * from './repos/ceu';
export * from './repos/holidays';
export * from './repos/settings';
export * from './repos/data';
