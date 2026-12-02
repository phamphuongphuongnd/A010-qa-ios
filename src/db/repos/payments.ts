import { and, asc, eq, gte, lte } from 'drizzle-orm';

import type { LocalDate } from '@/domain/types';

import { agencies, invoices, payments } from '../schema';
import type { AppDb, NewPayment, Payment } from '../types';

export function listPayments(db: AppDb, invoiceId: number): Payment[] {
  return db.select().from(payments).where(eq(payments.invoiceId, invoiceId)).orderBy(asc(payments.receivedOn), asc(payments.id)).all();
}

export function insertPayment(db: AppDb, data: NewPayment): number {
  return db.insert(payments).values(data).returning({ id: payments.id }).get().id;
}

export function getPayment(db: AppDb, id: number): Payment | null {
  return db.select().from(payments).where(eq(payments.id, id)).get() ?? null;
}

export function deletePaymentRow(db: AppDb, id: number): void {
  db.delete(payments).where(eq(payments.id, id)).run();
}

export interface ReceivedPayment extends Payment {
  agencyId: number;
  agencyName: string;
}

/** Agency (1099) payments received in [from, to] — Set-aside (S-17) and Reports "by payment date". W-2 never has payments. */
export function paymentsReceivedBetween(db: AppDb, from: LocalDate, to: LocalDate): ReceivedPayment[] {
  return db
    .select({ p: payments, agencyId: agencies.id, agencyName: agencies.name })
    .from(payments)
    .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
    .innerJoin(agencies, eq(agencies.id, invoices.agencyId))
    .where(and(gte(payments.receivedOn, from), lte(payments.receivedOn, to)))
    .orderBy(asc(payments.receivedOn), asc(payments.id))
    .all()
    .map((r) => ({ ...r.p, agencyId: r.agencyId, agencyName: r.agencyName }));
}
