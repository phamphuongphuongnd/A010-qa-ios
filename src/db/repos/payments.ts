import { asc, eq } from 'drizzle-orm';

import type { LocalDate } from '@/domain/types';

import { mapperOf, rawAll } from '../raw';
import { payments } from '../schema';
import type { AppDb, NewPayment, Payment } from '../types';

const mapPayment = mapperOf(payments);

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
  return rawAll(
    db,
    'select p.*, a.id as agency_id_, a.name as agency_name_ from payments p join invoices i on i.id = p.invoice_id join agencies a on a.id = i.agency_id ' +
      'where p.received_on >= ? and p.received_on <= ? order by p.received_on, p.id',
    [from, to],
    (r) => ({ ...mapPayment(r), agencyId: Number(r.agency_id_), agencyName: String(r.agency_name_) }),
  );
}
