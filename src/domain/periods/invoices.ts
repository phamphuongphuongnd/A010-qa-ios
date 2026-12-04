import { addDays, dateOf, daysBetween } from '../time';
import type { Cents, LineTag, LocalDate, LocalDateTime } from '../types';

/** "LKS-101", revision 1 → "LKS-101-R1" (§3.8). Numbers are given at Finalize, never to a Draft. */
export function invoiceNumber(prefix: string, number: number, revision = 0): string {
  return revision > 0 ? `${prefix}${number}-R${revision}` : `${prefix}${number}`;
}

export const INVOICE_STATUSES = ['draft', 'ready_to_send', 'sent', 'partially_paid', 'paid', 'overdue', 'closed_short'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const RECON_STATUSES = ['open', 'ready_to_submit', 'submitted', 'partially_paid', 'paid', 'overdue', 'closed_short'] as const;
export type ReconStatus = (typeof RECON_STATUSES)[number];

export type InvoiceState = {
  /** Billing period end (an unsent invoice is "Ready to send" once today is past it). */
  periodEnd: LocalDate;
  /** Mark as sent / Mark as submitted date; null while Draft / Open (also after Reopen). */
  sentOn: LocalDate | null;
  /** Issue date + Net X; null while unsent. */
  dueOn: LocalDate | null;
  totalCents: Cents;
  paidCents: Cents;
  /** The user chose "Close as short-paid". */
  closedShort: boolean;
};

/**
 * Invoice status on `today` (§3.9): Draft → Ready to send (period over) → Sent → Partially paid → Paid; Overdue = Sent or
 * Partially paid and today > Due date; Closed short wins over everything.
 */
export function invoiceStatus(s: InvoiceState, today: LocalDate): InvoiceStatus {
  if (s.closedShort) return 'closed_short';
  if (s.sentOn === null) return daysBetween(s.periodEnd, today) > 0 ? 'ready_to_send' : 'draft';
  if (s.paidCents >= s.totalCents) return 'paid';
  if (s.dueOn !== null && daysBetween(s.dueOn, today) > 0) return 'overdue';
  return s.paidCents > 0 ? 'partially_paid' : 'sent';
}

/** Reconciliation period (Portal agency) status: Open → Ready to submit → Submitted → Partially paid / Paid / Overdue / Closed short. */
export function reconStatus(s: InvoiceState, today: LocalDate): ReconStatus {
  const st = invoiceStatus(s, today);
  return st === 'draft' ? 'open' : st === 'ready_to_send' ? 'ready_to_submit' : st === 'sent' ? 'submitted' : st;
}

export const STATUS_LABEL: Record<InvoiceStatus | ReconStatus, string> = {
  draft: 'Draft',
  ready_to_send: 'Ready to send',
  sent: 'Sent',
  partially_paid: 'Partially paid',
  paid: 'Paid',
  overdue: 'Overdue',
  closed_short: 'Closed short',
  open: 'Open',
  ready_to_submit: 'Ready to submit',
  submitted: 'Submitted',
};

/** Outstanding = total − paid, never negative; 0 once closed short (the gap stays in reports as short-paid). */
export function outstandingCents(s: Pick<InvoiceState, 'totalCents' | 'paidCents' | 'closedShort'>): Cents {
  return s.closedShort ? 0 : Math.max(0, s.totalCents - s.paidCents);
}

/** Days past the Due date (0 when not overdue): MLLS-6 due Nov 16 → 16 on Dec 2. */
export function daysOverdue(dueOn: LocalDate, today: LocalDate): number {
  return Math.max(0, daysBetween(dueOn, today));
}

// ---------- Agency deadline to submit a job (E1) ----------

/** The last day the agency takes a job: the date of its Booked end + `days` (profile.billing.submitWithinDays). */
export function submitDeadline(bookedEnd: LocalDateTime, days: number): LocalDate {
  return addDays(dateOf(bookedEnd), days);
}

/** Days left to send by `deadline` on `today`: 0 = today is the last day, negative = past. */
export function daysToDeadline(deadline: LocalDate, today: LocalDate): number {
  return daysBetween(today, deadline);
}

/** "Warning" from this many days left (or past). */
export const DEADLINE_WARN_DAYS = 2;

// ---------- Short-pay: "Possible cuts" (§3.9) ----------

export type CutReason = 'matches_shortfall' | 'often_disputed';
export const CUT_REASON_LABEL: Record<CutReason, string> = {
  matches_shortfall: 'Matches the shortfall',
  often_disputed: 'Often disputed',
};

const DISPUTED: readonly LineTag[] = ['late_cancel', 'no_show', 'minimum', 'booked_time'];

export function isOftenDisputed(tags: readonly LineTag[]): boolean {
  return tags.some((t) => DISPUTED.includes(t));
}

export type CutCandidate<K> = { key: K; amountCents: Cents; tags: readonly LineTag[] };

/**
 * Lines the agency may have cut when it paid short (§3.9): first every line whose amount equals the shortfall exactly
 * ("Matches the shortfall" — among them Late cancellation / No-show / Minimum lines first), then the remaining Late
 * cancellation / No-show / Minimum lines ("Often disputed"). Keeps the given (invoice) order otherwise.
 */
export function suggestCuts<K>(lines: readonly CutCandidate<K>[], shortfallCents: Cents): { key: K; amountCents: Cents; reason: CutReason }[] {
  if (shortfallCents <= 0) return [];
  const matches = lines.filter((l) => l.amountCents === shortfallCents);
  const ordered = [...matches.filter((l) => isOftenDisputed(l.tags)), ...matches.filter((l) => !isOftenDisputed(l.tags))];
  const disputed = lines.filter((l) => l.amountCents !== shortfallCents && isOftenDisputed(l.tags));
  return [
    ...ordered.map((l) => ({ key: l.key, amountCents: l.amountCents, reason: 'matches_shortfall' as const })),
    ...disputed.map((l) => ({ key: l.key, amountCents: l.amountCents, reason: 'often_disputed' as const })),
  ];
}
