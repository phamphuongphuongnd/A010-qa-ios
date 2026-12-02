/**
 * S-13: everything the invoice PDF prints, read from the database (pure; HTML in src/pdf/invoiceHtml.ts). Never a
 * consumer name or session content: only the user's business info, the agency's billing contact and the lines.
 */
import { dueDate } from '@/domain/periods';
import type { LocalDate } from '@/domain/types';

import { getSettings, type BusinessInfo } from '@/db/repos/settings';
import type { AppDb } from '@/db/types';
import { invoiceShareName } from '@/files/paths';

import { invoiceDetail, type InvoiceDetailModel, type LineGroupView } from './model';

export interface InvoiceDoc {
  number: string;
  issuedOn: LocalDate;
  dueOn: LocalDate;
  periodLabel: string;
  from: BusinessInfo;
  billTo: { name: string; contact: string | null; address: string | null; email: string | null };
  groups: LineGroupView[];
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  explanation: string[] | null;
  paymentInstructions: string | null;
  /** S-20 "Invoice footer", printed after Payment instructions. */
  footer: string | null;
  note: string | null;
  /** "Invoice LKS-101 - Alex Rivera.pdf". */
  fileName: string;
  jobsCount: number;
}

/** S-12 "Review & send" needs at least a name and an address on the invoice (product.md S-12). */
export function businessReady(b: BusinessInfo): boolean {
  return (b.yourName.trim() !== '' || b.businessName.trim() !== '') && b.address.trim() !== '';
}

export function docFromModel(m: InvoiceDetailModel, business: BusinessInfo, today: LocalDate): InvoiceDoc | null {
  if (m.recon || !m.number) return null;
  const issuedOn = m.issuedOn ?? today;
  const due = m.dueOn ?? dueDate(issuedOn, m.netDays);
  const balance = m.stored === 'closed_short' ? 0 : Math.max(0, m.totalCents - m.paidCents);
  const name = business.yourName.trim() || business.businessName.trim();
  return {
    number: m.number,
    issuedOn,
    dueOn: due,
    periodLabel: m.periodLabel,
    from: business,
    billTo: { name: m.agency.name, contact: m.agency.contactName, address: m.agency.billingAddress, email: m.agency.billingEmail },
    groups: m.groups,
    totalCents: m.totalCents,
    paidCents: m.paidCents,
    balanceCents: balance,
    explanation: m.explanation.include && m.explanation.lines.length ? m.explanation.lines : null,
    paymentInstructions: business.paymentInstructions.trim() || null,
    // TODO(merge P2): `invoiceFooter` joins BusinessInfo (S1 / S-20) at the Phase 2 merge — read it loosely until then.
    footer: ((business as { invoiceFooter?: string }).invoiceFooter ?? '').trim() || null,
    note: m.note?.trim() || null,
    fileName: invoiceShareName(m.number, name),
    jobsCount: m.jobsCount,
  };
}

export function invoiceDoc(db: AppDb, id: number, today: LocalDate): InvoiceDoc | null {
  const m = invoiceDetail(db, id, today);
  if (!m) return null;
  return docFromModel(m, getSettings(db).business, today);
}
