/**
 * Layout choices that depend on text size, kept pure for tests (fact expo-device-bugs-checklist: pick the layout from
 * (width, fontScale), never from how long a text happens to be).
 */

/** Android reports 1.3f as 1.2999999 (A008 B-69, A007 B-151): compare scales with a small tolerance. */
export const atLeastScale = (fontScale: number, min: number) => fontScale >= min - 0.005;

/** product.md §5.0: from 130 % text the billing tables of S-06 / S-12 become vertical cards. */
export const STACK_TABLES_SCALE = 1.3;
export function billingStacked(fontScale: number): boolean {
  return atLeastScale(fontScale, STACK_TABLES_SCALE);
}

/**
 * Two cells side by side (Actual start / Actual end, Agency / Rate): the width a cell asks for before wrapping to its
 * own row grows with the text size, so "10:10 AM" never breaks mid-word at 200 % on a 320 dp phone.
 */
export function formCellBasis(fontScale: number, base = 140): number {
  return Math.round(base * Math.max(1, fontScale));
}

/**
 * Rows with an amount on the right (S-11 invoice row, Today's invoice row): from 150 % text the amount goes under the
 * texts, which then get the whole width — beside it, "$120.00 outstanding" broke mid-word ("outstandin / g", iOS QA B6,
 * Android LB-02).
 */
export function amountRowStacked(fontScale: number): boolean {
  return atLeastScale(fontScale, 1.5);
}

/**
 * Segmented control (S-05 Cancelled / No-show, Jobs and Invoices filters, form choices): the options stack under each
 * other from 200 % text, or once each gets less than 80 dp per text-scale unit — at Accessibility XL "Cancelled" was
 * cut to "Cancelle" and Android 200 % broke "Th/is mo/nth", "Upco/ming" (iOS QA B9, LB-02). `width` is the window
 * width; 40 = the screen's side padding and the control's own.
 */
export function segmentedStacked(width: number, fontScale: number, count: number): boolean {
  return segmentedLayout(width, fontScale, count) !== 'row';
}

/**
 * How a segmented control lays out (B-09): 'row' when every option has room; 'scroll' — one row the finger can slide
 * sideways — when the width is short but the text is not huge (4 options on a 320 dp phone no longer eat a third of the
 * screen stacked); 'stack' from 200 % text, where even one option per row is wide.
 */
export type SegmentedLayout = 'row' | 'scroll' | 'stack';
export function segmentedLayout(width: number, fontScale: number, count: number): SegmentedLayout {
  if (count < 2) return 'row';
  if (atLeastScale(fontScale, 2)) return 'stack';
  return (width - 40) / count / Math.max(1, fontScale) < 80 ? 'scroll' : 'row';
}

/** Job card quick actions (Complete · Cancelled · No-show): one row up to 130 % on ≥ 360 dp, else stacked. */
export function jobActionsStacked(width: number, fontScale: number): boolean {
  return atLeastScale(fontScale, 1.5) || (atLeastScale(fontScale, 1.3) && width < 400) || width < 330;
}
