/**
 * E1 — the agency's deadline to submit a job (profile.billing.submitWithinDays): the date of a job's Booked end + N days.
 * An unsent invoice / unsubmitted period shows the earliest deadline among its jobs ("Send by Fri, Dec 11"), in warning style
 * when 2 days or fewer are left, and "Past the agency's N-day window" once it has gone by.
 */
import { DEADLINE_WARN_DAYS, daysToDeadline, formatDayDate, formatShortDate, submitDeadline } from '@/domain';
import type { LocalDate } from '@/domain/types';
import { t } from '@/i18n';

import { rawRows } from '@/db/raw';
import type { AppDb } from '@/db/types';

export interface SubmitDeadline {
  /** The earliest deadline among the invoice's jobs. */
  date: LocalDate;
  /** 0 = today is the last day; negative = past. */
  daysLeft: number;
  /** The agency's window in days. */
  days: number;
  /** 2 days or fewer left, or past. */
  warn: boolean;
  past: boolean;
  /** Jobs whose deadline is that earliest date. */
  jobs: number;
}

/** Earliest deadline of the invoice's jobs under an N-day window; null when the agency has no window or the invoice has no jobs. */
export function invoiceDeadline(db: AppDb, invoiceId: number, days: number | null, today: LocalDate): SubmitDeadline | null {
  if (days === null) return null;
  const rows = rawRows<{ d: string; n: number }>(
    db,
    'select substr(booked_end, 1, 10) as d, count(*) as n from jobs where invoice_id = ? group by d order by d limit 1',
    [invoiceId],
  );
  const first = rows[0];
  if (!first) return null;
  const date = submitDeadline(first.d, days);
  const daysLeft = daysToDeadline(date, today);
  return { date, daysLeft, days, warn: daysLeft <= DEADLINE_WARN_DAYS, past: daysLeft < 0, jobs: Number(first.n) };
}

/** S-12: "Send by Fri, Dec 11" / "… · 2 days left" / "Send by today" / past → ask the agency. Today (`short`): shorter date and past text. */
export function deadlineText(d: SubmitDeadline, style: 'full' | 'short' = 'full'): string {
  if (d.past) return t(style === 'full' ? 'invoices:deadline.past' : 'invoices:deadline.pastShort', { days: d.days });
  if (d.daysLeft === 0) return t('invoices:deadline.sendByToday');
  const date = style === 'full' ? formatDayDate(d.date) : formatShortDate(d.date);
  if (d.warn) return t('invoices:deadline.sendByLeft', { date, count: d.daysLeft });
  return t('invoices:deadline.sendBy', { date });
}
