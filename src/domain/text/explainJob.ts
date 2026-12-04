import { billingBasis, type BillingBasis } from '../billing/basis';
import { roundTripTenths, travelApplies, travelHourlyScaled } from '../billing/billJob';
import { jobRateCents, surchargeAmount } from '../billing/surcharges';
import { formatPercent, formatRate, formatUsd } from '../money';
import { dateOf, formatDuration, formatHours, formatShortDate, formatTimeRange, formatWindow } from '../time';
import type { BilledLine, Cents, JobBilling, JobInput, RateProfile, SurchargeKind } from '../types';
import {
  ASSIGNMENT_TYPE_LABEL,
  EXPENSE_KIND_LABEL,
  formatMiles,
  minimumPhrase,
  SURCHARGE_LABEL,
  surchargeAmountText,
  tierBand,
} from './describeProfile';

/** One row of S-06 "How this was billed": a sentence, and the amount when the row is money. */
export type ExplainRow = { kind: 'step' | 'line' | 'note' | 'total'; text: string; amountCents?: Cents };

export type JobExplanation = {
  rows: ExplainRow[];
  /** S-12 "Explanation of charges" sentence ("Nov 17 — worked 1 h 10 min; Lakeside bills a 2-hour minimum."); null when the Job needs none. */
  sentence: string | null;
};

const SCALE = 10000;

/** "2.0 h × $60.00 = $120.00"; the window line of a split Job reads "1.5 h after-hours × $106.25 = $159.38". */
function serviceLineText(l: BilledLine, split: boolean): string {
  const label = split && l.tags.includes('after_hours') ? ' after-hours' : '';
  return `${formatHours(l.minutes ?? 0)}${label} × ${formatRate(l.rateCents ?? 0)} = ${formatUsd(l.amountCents)}`;
}

function sizeSteps(basis: BillingBasis, profile: RateProfile, job: JobInput): ExplainRow[] {
  const rows: ExplainRow[] = [];
  const o = job.outcome;
  if (o.kind === 'completed') {
    const brk = job.unpaidBreakMinutes ?? 0;
    rows.push({ kind: 'step', text: `Worked ${formatDuration(basis.workedMinutes + brk)} (${formatTimeRange(o.actualStart, o.actualEnd)})` });
    if (brk > 0) rows.push({ kind: 'step', text: `Unpaid break −${formatDuration(brk)} = ${formatDuration(basis.workedMinutes)}` });
    if (basis.rounded) {
      rows.push({ kind: 'step', text: `Rounded up to ${formatDuration(basis.roundedMinutes)} (${profile.roundingMinutes}-min increment)` });
    }
  } else {
    rows.push({ kind: 'step', text: `Booked ${formatDuration(basis.workedMinutes)} (${formatTimeRange(job.bookedStart, job.bookedEnd)})` });
  }
  if (basis.bookedApplied) {
    rows.push({ kind: 'step', text: `Billed at the booked ${formatHours(basis.spanMinutes)} (this agency pays booked time when a job ends early)` });
  } else if (basis.minimumApplied) {
    const travel = profile.travelCountsTowardMinimum && profile.travelTime.enabled && job.travelMinutes > 0 ? ', travel time counts toward it' : '';
    rows.push({ kind: 'step', text: `Raised to ${formatHours(basis.spanMinutes)} (${minimumPhrase(basis.minimumMinutes)}${travel})` });
  }
  return rows;
}

function rateLabel(job: JobInput, profile: RateProfile): string {
  if (job.rateOverrideCents != null && job.rateOverrideCents > 0) return `Rate agreed for this job ${formatRate(job.rateOverrideCents)}/h`;
  const team = job.team && profile.teamRateCents !== null;
  return `${team ? 'Team' : ASSIGNMENT_TYPE_LABEL[job.type]} rate ${formatRate(jobRateCents(job, profile))}/h`;
}

function surchargeRow(kind: SurchargeKind, source: 'auto' | 'user', profile: RateProfile): string {
  const amount = surchargeAmountText(surchargeAmount(kind, profile), true);
  const ah = profile.afterHours;
  const window = kind === 'after_hours' && ah.appliesTo === 'hours_in_window' ? ` for hours ${formatWindow(ah.fromMinute, ah.toMinute)}` : '';
  return `${SURCHARGE_LABEL[kind]} ${amount}${window}${source === 'user' ? ' (set by you)' : ''}`;
}

function mileageRow(job: JobInput, profile: RateProfile, line: BilledLine | undefined): ExplainRow | null {
  const m = profile.mileage;
  if (!m.enabled || job.milesTenths <= 0) return null;
  const rt = roundTripTenths(job.milesTenths, profile);
  const base = m.entry === 'one_way' ? `${formatMiles(job.milesTenths)} mi one way (${formatMiles(rt)} mi round trip)` : `${formatMiles(rt)} mi round trip`;
  const amount = line?.amountCents ?? 0;
  const pay = line ? `${formatMiles(line.milesTenths ?? 0)} mi × ${formatRate(m.perMileCents)} = ${formatUsd(amount)}` : formatUsd(0);
  const text = m.freeMiles > 0 ? `Mileage: ${base}, first ${m.freeMiles} mi unpaid → ${pay}` : `Mileage: ${base} × ${formatRate(m.perMileCents)} = ${formatUsd(amount)}`;
  return { kind: 'line', text, amountCents: amount };
}

function travelTimeRow(job: JobInput, profile: RateProfile, line: BilledLine | undefined): ExplainRow | null {
  const t = profile.travelTime;
  if (!t.enabled || job.travelMinutes <= 0) return null;
  const rate = `${formatRate(travelHourlyScaled(job, profile) / SCALE)}/h`;
  const amount = line?.amountCents ?? 0;
  const rounded = t.roundingMinutes > 0 ? ` (rounded up to ${t.roundingMinutes} min)` : '';
  const text =
    t.freeMinutes > 0
      ? `Travel time: ${formatDuration(job.travelMinutes)}, first ${formatDuration(t.freeMinutes)} unpaid → ${
          line ? `${formatDuration(line.minutes ?? 0)}${rounded} × ${rate} = ${formatUsd(amount)}` : formatUsd(0)
        }`
      : `Travel time: ${formatDuration(job.travelMinutes)}${rounded} × ${rate} = ${formatUsd(amount)}`;
  return { kind: 'line', text, amountCents: amount };
}

/**
 * S-06 "How this was billed" rows and the S-12 "Explanation of charges" sentence for one Job, from the Job, its Rule
 * snapshot and its stored billing. `agencyName` is the short name used in sentences ("Lakeside").
 */
export function explainJob(job: JobInput, profile: RateProfile, billing: JobBilling, opts: { agencyName: string }): JobExplanation {
  const basis = billingBasis(job, profile);
  const o = job.outcome;
  const rows: ExplainRow[] = [];

  if (o.kind === 'cancelled' && basis.notice) {
    const band = tierBand(profile.cancellationTiers, basis.notice.tierIndex, 'long');
    const notice = formatDuration(Math.max(0, basis.notice.minutes));
    const clock = profile.cancellationClock === 'weekdays' ? ', weekdays only' : '';
    rows.push({ kind: 'step', text: `Cancelled with ${notice} notice${clock} (${band} → ${formatPercent(basis.percent)})` });
    if (!billing.billable) {
      rows.push({ kind: 'note', text: `Not billable (${band} notice)` });
      rows.push({ kind: 'total', text: 'Total', amountCents: 0 });
      return { rows, sentence: null };
    }
  } else if (o.kind === 'no_show') {
    rows.push({ kind: 'step', text: `No-show: billed at ${formatPercent(basis.percent)} of booked hours` });
  }

  const flat = job.flatFeeCents != null && job.flatFeeCents > 0;
  const service = billing.lines.filter((l) => l.group === 'service');
  if (flat) {
    rows.push({ kind: 'step', text: `Flat fee agreed with the agency ${formatUsd(job.flatFeeCents ?? 0)}` });
    if (basis.percent !== 100) rows.push({ kind: 'step', text: `${formatPercent(basis.percent)} of the flat fee` });
    for (const l of service) rows.push({ kind: 'line', text: `Flat fee = ${formatUsd(l.amountCents)}`, amountCents: l.amountCents });
  } else {
    rows.push(...sizeSteps(basis, profile, job));
    if (basis.percent !== 100) {
      rows.push({
        kind: 'step',
        text: `${formatPercent(basis.percent)} of ${formatHours(basis.spanMinutes)} = ${formatHours(billing.billableMinutes)}`,
      });
    }

    rows.push({ kind: 'step', text: rateLabel(job, profile) });
    for (const s of billing.surcharges) rows.push({ kind: 'step', text: surchargeRow(s.kind, s.source, profile) });
    for (const l of service) rows.push({ kind: 'line', text: serviceLineText(l, service.length > 1), amountCents: l.amountCents });
  }

  if (travelApplies(job, profile, basis)) {
    const mi = mileageRow(job, profile, billing.lines.find((l) => l.tags.includes('mileage')));
    if (mi) rows.push(mi);
    const tt = travelTimeRow(job, profile, billing.lines.find((l) => l.tags.includes('travel_time')));
    if (tt) rows.push(tt);
  } else if (job.milesTenths > 0 && profile.mileage.enabled) {
    rows.push({ kind: 'note', text: 'Mileage not paid on late cancellations' });
  }

  for (const e of job.expenses) {
    if (e.amountCents <= 0) continue;
    const label = EXPENSE_KIND_LABEL[e.kind];
    rows.push(
      e.reimbursable
        ? { kind: 'line', text: `${label} (reimbursed) ${formatUsd(e.amountCents)}`, amountCents: e.amountCents }
        : { kind: 'note', text: `${label} (not reimbursed) ${formatUsd(e.amountCents)} — reports only` },
    );
  }
  rows.push({ kind: 'total', text: 'Total', amountCents: billing.totalCents });

  return { rows, sentence: chargeSentence(job, profile, billing, basis, opts.agencyName) };
}

function chargeSentence(job: JobInput, profile: RateProfile, billing: JobBilling, basis: BillingBasis, agency: string): string | null {
  if (!billing.billable) return null;
  const o = job.outcome;
  const parts: string[] = [];
  if (job.flatFeeCents != null && job.flatFeeCents > 0) {
    parts.push(`flat fee agreed with ${agency}`);
    return `${formatShortDate(dateOf(job.bookedStart))} — ${parts.join('; ')}.`;
  }
  if (o.kind === 'completed') {
    const worked = `worked ${formatDuration(basis.workedMinutes)}`;
    if (basis.bookedApplied) parts.push(`${worked}; ${agency} bills the booked ${formatHours(basis.spanMinutes)}`);
    else if (basis.minimumApplied) parts.push(`${worked}; ${agency} bills a ${minimumPhrase(basis.minimumMinutes)}`);
    else if (basis.rounded) {
      parts.push(`${worked}, rounded up to ${formatDuration(basis.roundedMinutes)} (${profile.roundingMinutes}-min increment)`);
    } else if (billing.surcharges.length) parts.push(worked);
  } else if (o.kind === 'cancelled' && basis.notice) {
    const band = tierBand(profile.cancellationTiers, basis.notice.tierIndex, 'long');
    parts.push(
      `cancelled with ${formatDuration(Math.max(0, basis.notice.minutes))} notice; ${band} is billed at ${formatPercent(basis.percent)} of booked hours`,
    );
  } else if (o.kind === 'no_show') {
    const mileage = billing.lines.some((l) => l.tags.includes('mileage'));
    const free = profile.mileage.freeMiles;
    const plus = mileage ? (free > 0 ? ` plus mileage over ${free} mi` : ' plus mileage') : '';
    parts.push(`no-show; billed ${formatPercent(basis.percent)} of booked hours${plus}`);
  }
  if (parts.length === 0) return null;

  for (const s of billing.surcharges) {
    const ah = profile.afterHours;
    if (s.kind === 'after_hours' && ah.appliesTo === 'hours_in_window') {
      const win = billing.lines.filter((l) => l.group === 'service' && l.tags.includes('after_hours'));
      const minutes = win.reduce((sum, l) => sum + (l.minutes ?? 0), 0);
      const isSplit = billing.lines.filter((l) => l.group === 'service').length > 1;
      parts.push(
        isSplit
          ? `${SURCHARGE_LABEL[s.kind].toLowerCase()} ${surchargeAmountText(ah.amount, true)} for ${formatDuration(minutes)} in the ${formatWindow(ah.fromMinute, ah.toMinute)} window`
          : `${SURCHARGE_LABEL[s.kind].toLowerCase()} ${surchargeAmountText(ah.amount, true)}`,
      );
    } else {
      parts.push(`${SURCHARGE_LABEL[s.kind].toLowerCase()} ${surchargeAmountText(surchargeAmount(s.kind, profile), true)}`);
    }
  }
  return `${formatShortDate(dateOf(job.bookedStart))} — ${parts.join('; ')}.`;
}

/**
 * S-05 live text while closing a Job: cancelled → ["Notice: 18 h · under 24 h → 100% of booked hours",
 * "Billable: 2.0 h × $60.00 = $120.00"] or "Not billable (48 h or more notice)"; no-show →
 * ["No-show: 100% of 2.0 h = $120.00 + mileage $7.00"]. Empty for a completed Job.
 */
export function outcomePreview(job: JobInput, profile: RateProfile, billing: JobBilling): string[] {
  const basis = billingBasis(job, profile);
  const o = job.outcome;
  const service = billing.lines.filter((l) => l.group === 'service');
  const serviceTotal = service.reduce((s, l) => s + l.amountCents, 0);
  if (o.kind === 'cancelled' && basis.notice) {
    const band = tierBand(profile.cancellationTiers, basis.notice.tierIndex, 'long');
    const notice = `Notice: ${formatDuration(Math.max(0, basis.notice.minutes))} · ${band} → ${formatPercent(basis.percent)} of booked hours`;
    if (!billing.billable) return [notice, `Not billable (${band} notice)`];
    const calc =
      service.length === 1 && service[0].tags.includes('flat_rate')
        ? `flat fee ${formatUsd(serviceTotal)}`
        : service.length === 1
        ? `${formatHours(service[0].minutes ?? 0)} × ${formatRate(service[0].rateCents ?? 0)} = ${formatUsd(serviceTotal)}`
        : `${formatHours(billing.billableMinutes)} = ${formatUsd(serviceTotal)}`;
    return [notice, `Billable: ${calc}`];
  }
  if (o.kind === 'no_show') {
    const extras = billing.lines
      .filter((l) => l.group === 'travel')
      .map((l) => ` + ${l.tags.includes('mileage') ? 'mileage' : 'travel time'} ${formatUsd(l.amountCents)}`)
      .join('');
    return [`No-show: ${formatPercent(basis.percent)} of ${formatHours(basis.spanMinutes)} = ${formatUsd(serviceTotal)}${extras}`];
  }
  return [];
}
