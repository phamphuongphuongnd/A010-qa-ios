/**
 * The live result box (LiveTotal) of S-03, S-04 and S-05 as plain parts: `lead` + **`bold`** + `tail` and the amount.
 * Numbers and rule phrases come from the engine (src/domain); the connecting words from i18n.
 */
import {
  billingBasis,
  formatDuration,
  formatHours,
  formatRate,
  formatUsd,
  minimumPhrase,
  outcomePreview,
  payW2,
  spanMinutes,
  type JobBilling,
  type JobInput,
  type LocalDateTime,
  type RateProfile,
} from '@/domain';

import { t } from '@/i18n';

export interface LiveParts {
  lead: string;
  bold: string;
  /** Second line (muted reasons: "2-hour minimum · + parking $8.00"). */
  tail?: string;
  totalCents: number;
  /** Not billable (muted box). */
  muted?: boolean;
}

/** "2.0 h × $60.00" (one service line), "Flat fee" (a negotiated flat fee: no hours) or "2.0 h" (split after-hours lines). */
export function serviceCalc(billing: JobBilling): string {
  const service = billing.lines.filter((l) => l.group === 'service');
  if (service.length === 1) {
    if (service[0].tags.includes('flat_rate')) return t('jobs:live.flatFeeCalc');
    return `${formatHours(service[0].minutes ?? 0)} × ${formatRate(service[0].rateCents ?? 0)}`;
  }
  return formatHours(billing.billableMinutes);
}

/** Upcoming (S-03): "Estimated · 2.0 h × $60.00 · $120.00"; a rate agreed for the job says so on the second line. */
export function estimateParts(billing: JobBilling): LiveParts {
  const agreed = billing.lines.some((l) => l.group === 'service' && l.tags.includes('rate_override'));
  return {
    lead: t('jobs:live.estimated'),
    bold: serviceCalc(billing),
    ...(agreed ? { tail: t('jobs:live.rateAgreed') } : {}),
    totalCents: billing.totalCents,
  };
}

/** Travel / reimbursed-expense extras: "+ mileage $4.20", "+ parking $8.00". */
function extras(job: JobInput, billing: JobBilling): string[] {
  const out: string[] = [];
  for (const l of billing.lines) {
    if (l.group === 'travel') {
      out.push(t(l.tags.includes('mileage') ? 'jobs:live.plusMileage' : 'jobs:live.plusTravel', { amount: formatUsd(l.amountCents) }));
    }
  }
  for (const e of job.expenses) {
    if (e.reimbursable && e.amountCents > 0) {
      out.push(t('jobs:live.plusExpense', { kind: t(`jobs:expenseKinds.${e.kind}`).toLowerCase(), amount: formatUsd(e.amountCents) }));
    }
  }
  return out;
}

/**
 * Completed (S-03 Already done, S-04): "1 h 10 min worked → **2.0 h billed**" + "2-hour minimum · + parking $8.00".
 */
export function completedParts(job: JobInput, profile: RateProfile, billing: JobBilling): LiveParts {
  const basis = billingBasis(job, profile);
  const flat = job.flatFeeCents != null && job.flatFeeCents > 0;
  const brk = job.unpaidBreakMinutes ?? 0;
  const reasons: string[] = [];
  // A flat fee has no hours, rounding, Minimum or Surcharges to explain; the unpaid break still shows what was taken off.
  if (brk > 0) reasons.push(t('jobs:live.unpaidBreak', { duration: formatDuration(brk) }));
  if (!flat) {
    if (basis.bookedApplied) reasons.push(t('jobs:live.bookedTime'));
    else if (basis.minimumApplied) reasons.push(minimumPhrase(basis.minimumMinutes));
    else if (basis.rounded) reasons.push(t('jobs:live.increment', { minutes: profile.roundingMinutes }));
    if (job.rateOverrideCents != null && job.rateOverrideCents > 0) reasons.push(t('jobs:live.rateAgreed'));
  }
  for (const s of billing.surcharges) reasons.push(t(`jobs:surcharges.${s.kind}`));
  reasons.push(...extras(job, billing));
  return {
    lead: t('jobs:live.worked', { worked: formatDuration(basis.workedMinutes) }),
    bold: flat ? t('jobs:live.flatFee') : t('jobs:live.billed', { billed: formatHours(billing.billableMinutes) }),
    tail: reasons.length ? reasons.join(' · ') : undefined,
    totalCents: billing.totalCents,
  };
}

/**
 * S-05: cancelled → "Billable · **2.0 h × $60.00**" or "Not billable (48 h or more notice)"; no-show →
 * "No-show: 100% of 2.0 h = $120.00 · **+ mileage $7.00**".
 */
export function outcomeParts(job: JobInput, profile: RateProfile, billing: JobBilling): LiveParts {
  const lines = outcomePreview(job, profile, billing);
  if (job.outcome.kind === 'cancelled') {
    if (!billing.billable) return { lead: lines[1] ?? '', bold: '', totalCents: 0, muted: true };
    return { lead: t('jobs:live.billable'), bold: serviceCalc(billing), tail: reimbursedTail(job), totalCents: billing.totalCents };
  }
  const [first = ''] = lines;
  const cut = first.indexOf(' + ');
  const base = cut >= 0 ? first.slice(0, cut) : first;
  const travel = cut >= 0 ? first.slice(cut + 1) : '';
  return { lead: base, bold: travel, tail: reimbursedTail(job), totalCents: billing.totalCents };
}

function reimbursedTail(job: JobInput): string | undefined {
  const parts = job.expenses
    .filter((e) => e.reimbursable && e.amountCents > 0)
    .map((e) => t('jobs:live.plusExpense', { kind: t(`jobs:expenseKinds.${e.kind}`).toLowerCase(), amount: formatUsd(e.amountCents) }));
  return parts.length ? parts.join(' · ') : undefined;
}

/** W-2: "4 h × $32.00 · estimated, before taxes". */
export function w2Parts(start: LocalDateTime, end: LocalDateTime, wageCents: number): LiveParts {
  const total = payW2(start, end, wageCents);
  const minutes = spanMinutes(start, end);
  return {
    lead: '',
    bold: t('jobs:live.w2', { hours: formatDuration(minutes), wage: formatRate(wageCents) }),
    tail: t('jobs:live.w2Note'),
    totalCents: total,
  };
}
