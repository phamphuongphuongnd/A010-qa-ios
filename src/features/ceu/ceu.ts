/**
 * S-18 CEU log (F-16): certification cycle progress ("2.0 of 8.0 CEUs · PS 1.6 of 6.0") and the S-18a form rules.
 * CEUs are stored in tenths (0.6 CEU = 6). Pure: tested in __tests__.
 */
import type { LocalDate } from '@/domain/types';

import type { CeuCategory } from '@/db/schema';
import type { CeuCycle } from '@/db/repos/settings';
import type { CeuEntry } from '@/db/types';
import { t } from '@/i18n';

/** RID's usual cycle (product.md S-18: "Required total" 8.0, "Required PS" 6.0): 4 calendar years from this one. */
export function defaultCycle(today: LocalDate): CeuCycle {
  const y = Number(today.slice(0, 4));
  return { start: `${y}-01-01`, end: `${y + 3}-12-31`, requiredTenths: 80, psRequiredTenths: 60 };
}

/** "0.6", "2.0", "10.0". */
export const formatCeus = (tenths: number) => (tenths / 10).toFixed(1);

export interface CeuProgress {
  totalTenths: number;
  psTenths: number;
  /** 0…1 of the required total / PS (capped at 1). */
  totalShare: number;
  psShare: number;
  /** Whole percent of the total ("25%"). */
  percent: number;
}

/** Courses dated inside the cycle (both ends included) count. */
export function ceuProgress(entries: readonly Pick<CeuEntry, 'date' | 'ceusTenths' | 'category'>[], cycle: CeuCycle): CeuProgress {
  const inside = entries.filter((e) => e.date >= cycle.start && e.date <= cycle.end);
  const totalTenths = inside.reduce((s, e) => s + e.ceusTenths, 0);
  const psTenths = inside.filter((e) => e.category === 'PS').reduce((s, e) => s + e.ceusTenths, 0);
  const share = (n: number, of: number) => (of > 0 ? Math.min(1, n / of) : 1);
  return {
    totalTenths,
    psTenths,
    totalShare: share(totalTenths, cycle.requiredTenths),
    psShare: share(psTenths, cycle.psRequiredTenths),
    percent: Math.floor(share(totalTenths, cycle.requiredTenths) * 100),
  };
}

/** S-19 row value "2.0 of 8.0". */
export const progressShort = (p: CeuProgress, cycle: CeuCycle) => t('system:s18.short', { done: formatCeus(p.totalTenths), required: formatCeus(cycle.requiredTenths) });

export interface CeuForm {
  title: string;
  provider: string;
  date: LocalDate;
  /** CEUs as typed (0.1–10, one decimal); null = empty. */
  ceus: number | null;
  category: CeuCategory;
  note: string;
}

export const emptyCeuForm = (today: LocalDate): CeuForm => ({ title: '', provider: '', date: today, ceus: null, category: 'PS', note: '' });

export function ceuFormOf(e: CeuEntry): CeuForm {
  return { title: e.title, provider: e.provider ?? '', date: e.date, ceus: e.ceusTenths / 10, category: e.category, note: e.note ?? '' };
}

export function validateCeu(f: CeuForm): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.title.trim()) e.title = t('system:s18a.errors.title');
  if (f.ceus == null || !(f.ceus >= 0.1 && f.ceus <= 10) || Math.round(f.ceus * 10) !== f.ceus * 10) e.ceus = t('system:s18a.errors.ceus');
  return e;
}

export function ceuRow(f: CeuForm) {
  return {
    title: f.title.trim(),
    provider: f.provider.trim() || null,
    date: f.date,
    ceusTenths: Math.round((f.ceus ?? 0) * 10),
    category: f.category,
    note: f.note.trim() || null,
  };
}

export function validateCycle(c: { start: LocalDate; end: LocalDate; required: number | null; ps: number | null }): Record<string, string> {
  const e: Record<string, string> = {};
  if (c.end <= c.start) e.end = t('system:s18.errors.end');
  if (c.required == null || !(c.required > 0 && c.required <= 100)) e.required = t('system:s18.errors.required');
  if (c.ps == null || !(c.ps >= 0) || (c.required != null && c.ps > c.required)) e.ps = t('system:s18.errors.ps');
  return e;
}
