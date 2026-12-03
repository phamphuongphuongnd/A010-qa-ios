/**
 * S-09 "Try a job" (Rule preview): a made-up job billed with the real engine (src/domain `billJob` / `explainJob`)
 * against the rules being edited. Nothing is saved.
 */
import { addDays, billJob, explainJob, formatHours, formatRate, formatUsd, type JobExplanation } from '@/domain';
import type { AssignmentType, BilledLine, JobBilling, JobInput, LocalDate, LocalDateTime, RateProfile } from '@/domain/types';
import { t } from '@/i18n';

export type PreviewOutcome = 'completed' | 'cancelled' | 'no_show';

export interface PreviewState {
  type: AssignmentType;
  date: LocalDate;
  /** Minutes after midnight. An end at or before the start ends the next day. */
  start: number;
  end: number;
  team: boolean;
  milesTenths: number | null;
  outcome: PreviewOutcome;
  /** Cancelled: hours of notice before the start. */
  noticeHours: number | null;
}

export function initialPreview(today: LocalDate, rules: RateProfile): PreviewState {
  const firstOwn = (Object.keys(rules.typeRatesCents) as AssignmentType[])[0];
  return { type: firstOwn ?? 'medical', date: today, start: 9 * 60, end: 11 * 60, team: false, milesTenths: null, outcome: 'completed', noticeHours: 24 };
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const at = (date: LocalDate, minute: number): LocalDateTime => `${date}T${hhmm(minute)}`;

/** Minutes → LocalDateTime `hours` before `start`. */
function minusHours(start: LocalDateTime, hours: number): LocalDateTime {
  const ms = Date.parse(`${start}:00Z`) - Math.round(hours * 60) * 60_000;
  return new Date(ms).toISOString().slice(0, 16);
}

export function previewJob(s: PreviewState): JobInput {
  const bookedStart = at(s.date, s.start);
  const bookedEnd = at(s.end <= s.start ? addDays(s.date, 1) : s.date, s.end);
  const outcome: JobInput['outcome'] =
    s.outcome === 'completed'
      ? { kind: 'completed', actualStart: bookedStart, actualEnd: bookedEnd }
      : s.outcome === 'cancelled'
        ? { kind: 'cancelled', noticeAt: minusHours(bookedStart, s.noticeHours ?? 0) }
        : { kind: 'no_show' };
  return {
    type: s.type,
    team: s.team,
    bookedStart,
    bookedEnd,
    offeredAt: null,
    outcome,
    milesTenths: s.milesTenths ?? 0,
    travelMinutes: 0,
    surchargeOverrides: {},
    expenses: [],
  };
}

export interface PreviewResult {
  billing: JobBilling;
  explanation: JobExplanation;
  /** LiveTotal lines: "2.0 h × $70.00 = $140.00", "+ mileage $4.20". */
  lines: string[];
  total: string;
}

function lineText(l: BilledLine): string {
  if (l.group === 'service') return `${formatHours(l.minutes ?? 0)} × ${formatRate(l.rateCents ?? 0)} = ${formatUsd(l.amountCents)}`;
  if (l.tags.includes('mileage')) return t('agencies:preview.plusMileage', { amount: formatUsd(l.amountCents) });
  if (l.tags.includes('travel_time')) return t('agencies:preview.plusTravelTime', { amount: formatUsd(l.amountCents) });
  return t('agencies:preview.plusOther', { amount: formatUsd(l.amountCents) });
}

/** null when the job can't be billed (longer than 16 h). */
export function runPreview(s: PreviewState, rules: RateProfile, holidays: ReadonlySet<LocalDate>, agencyName: string): PreviewResult | null {
  try {
    const job = previewJob(s);
    const billing = billJob(job, rules, { holidays });
    const explanation = explainJob(job, rules, billing, { agencyName: agencyName || t('agencies:preview.thisAgency') });
    const lines = billing.billable ? billing.lines.map(lineText) : [t('agencies:preview.notBillable')];
    return { billing, explanation, lines, total: billing.billable ? formatUsd(billing.totalCents) : formatUsd(0) };
  } catch {
    return null;
  }
}
