import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Both drivers are synchronous: expo-sqlite on the phone, better-sqlite3 in Jest. Repositories take this type so the
 * same code runs in both (pattern from A006 – A008).
 */
export type AppDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
/** A database or an open transaction (`db.transaction((tx) => …)`). */
export type DbOrTx = AppDb | Parameters<Parameters<AppDb['transaction']>[0]>[0];

export type Agency = typeof schema.agencies.$inferSelect;
export type NewAgency = typeof schema.agencies.$inferInsert;
export type RateProfileRow = typeof schema.rateProfiles.$inferSelect;
export type W2Source = typeof schema.w2Sources.$inferSelect;
export type NewW2Source = typeof schema.w2Sources.$inferInsert;
export type Job = typeof schema.jobs.$inferSelect;
export type NewJob = typeof schema.jobs.$inferInsert;
export type Expense = typeof schema.expenses.$inferSelect;
export type NewExpense = typeof schema.expenses.$inferInsert;
export type Invoice = typeof schema.invoices.$inferSelect;
export type NewInvoice = typeof schema.invoices.$inferInsert;
export type InvoiceLine = typeof schema.invoiceLines.$inferSelect;
export type NewInvoiceLine = typeof schema.invoiceLines.$inferInsert;
export type Payment = typeof schema.payments.$inferSelect;
export type NewPayment = typeof schema.payments.$inferInsert;
export type CeuEntry = typeof schema.ceuEntries.$inferSelect;
export type NewCeuEntry = typeof schema.ceuEntries.$inferInsert;
export type Holiday = typeof schema.holidays.$inferSelect;

/** Fields a caller may change on an existing row (never the id). */
export type Patch<T> = Partial<Omit<T, 'id'>>;
