/** S-17 Set-aside (product.md §3.10): the user's % × 1099 payments received in the chosen range. Arithmetic only. */
import { setAside, setAsidePeriod, type SetAsideRange, type SetAsideResult } from '@/domain/setaside';
import type { LocalDate } from '@/domain/types';

import { paymentsReceivedBetween } from '@/db/repos/payments';
import { getSettings } from '@/db/repos/settings';
import type { AppDb } from '@/db/types';

export function setAsideModel(db: AppDb, range: SetAsideRange, today: LocalDate): SetAsideResult & { taxesPercent: number | null; retirementPercent: number | null } {
  const p = setAsidePeriod(range, today);
  const received = paymentsReceivedBetween(db, p.start, p.end).reduce((s, x) => s + x.amountCents, 0);
  const pct = getSettings(db).setAside;
  return { ...setAside(received, pct), ...pct };
}

/** "25" → 25, "" → null (off); null for anything outside 0–100 too (shown as an error). */
export function parsePercent(text: string): { value: number | null; error: boolean } {
  const s = text.trim();
  if (!s) return { value: null, error: false };
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return { value: null, error: true };
  const n = Number(s);
  return n > 100 ? { value: null, error: true } : { value: n, error: false };
}
