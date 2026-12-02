/**
 * S-06 "How this was billed": the engine's explanation rows (explainJob, src/domain) → BillingBreakdown steps — the
 * sentence on the left, the reason as a muted second line, the number on the right (mockup 05-s-06-job-detail.html).
 */
import { formatUsd, type ExplainRow } from '@/domain';

import type { BillingStep } from '@/ui';

type Icon = BillingStep['icon'];

function iconFor(text: string, kind: ExplainRow['kind']): Icon {
  if (kind === 'note') return 'info';
  if (/^(Worked|Booked)/.test(text)) return 'clock';
  if (/^(Rounded|Raised)/.test(text) || /^\d+(\.\d+)?% of /.test(text)) return 'arrow-r';
  if (/^Cancelled/.test(text)) return 'x';
  if (/^No-show/.test(text)) return 'noshow';
  if (/^After-hours/.test(text)) return 'moon';
  if (/^Weekend/.test(text)) return 'calendar';
  if (/^Short notice/.test(text)) return 'alert';
  if (/^Team rate/.test(text)) return 'team';
  if (/ rate \$/.test(text)) return 'dollar';
  if (/^Mileage/.test(text)) return 'car';
  if (/^Travel time/.test(text)) return 'clock';
  if (/^\d+(\.\d+)? h/.test(text)) return 'check';
  return 'note';
}

/** "Worked 1 h 10 min (9:00–10:10 AM)" → ["Worked 1 h 10 min", "9:00–10:10 AM"]. */
function splitParen(text: string): [string, string | undefined] {
  const m = /^(.*\S) \(([^()]+)\)$/.exec(text);
  return m ? [m[1]!, m[2]] : [text, undefined];
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** One row → one step. */
export function stepOf(row: ExplainRow): BillingStep {
  const icon = iconFor(row.text, row.kind);
  let text = row.text;
  let detail: string | undefined;
  let value: string | undefined;
  let calc = false;

  if (row.kind === 'line') {
    // Money line: the amount goes right; "= $x" / "→ $x" leave the sentence.
    value = row.amountCents !== undefined ? formatUsd(row.amountCents) : undefined;
    const eq = text.lastIndexOf(' = ');
    const arrow = text.lastIndexOf(' → ');
    if (/^\d+(\.\d+)? h/.test(text)) {
      calc = true;
      if (eq >= 0) text = text.slice(0, eq);
    } else if (arrow >= 0) {
      // "Mileage: 26 mi round trip, first 20 mi unpaid → 6 mi × $0.70 = $4.20"
      const pay = text.slice(arrow + 3);
      text = text.slice(0, arrow);
      const payCalc = pay.lastIndexOf(' = ') >= 0 ? pay.slice(0, pay.lastIndexOf(' = ')) : '';
      const comma = text.indexOf(', ');
      if (comma >= 0) {
        detail = cap(text.slice(comma + 2)) + (payCalc ? ` · ${payCalc}` : '');
        text = text.slice(0, comma);
      } else if (payCalc) detail = payCalc;
    } else if (eq >= 0) {
      // "Mileage: 22 mi round trip × $0.70 = $15.40"
      text = text.slice(0, eq);
    } else {
      // "Parking (reimbursed) $12.00"
      text = text.replace(/ \$[\d,]+\.\d{2}$/, '');
    }
    [text, detail] = detail ? [text, detail] : splitParen(text);
    return { icon, text, detail, value, calc };
  }

  // Rate / surcharge step: "Medical rate $60.00/h", "After-hours +$10.00/h (set by you)", "After-hours +25% for hours 6 PM–8 AM".
  const rate = /^(.*?) (\+?\$[\d,]+(?:\.\d+)?\/h|\+\d+(?:\.\d+)?%)(.*)$/.exec(text);
  if (rate && row.kind === 'step') {
    text = rate[1]!;
    value = rate[2];
    const rest = rate[3]!.trim().replace(/^\(|\)$/g, '');
    detail = rest ? cap(rest) : undefined;
    return { icon, text, detail, value };
  }
  [text, detail] = splitParen(text);
  return { icon, text, detail };
}

/** Steps + total of BillingBreakdown from the explanation rows. */
export function explainSteps(rows: readonly ExplainRow[]): { steps: BillingStep[]; totalCents: number } {
  const steps: BillingStep[] = [];
  let totalCents = 0;
  for (const r of rows) {
    if (r.kind === 'total') totalCents = r.amountCents ?? 0;
    else steps.push(stepOf(r));
  }
  return { steps, totalCents };
}
