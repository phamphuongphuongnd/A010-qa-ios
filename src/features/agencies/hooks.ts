/** Live data of S-08 / S-09 / S-10 (useLive re-reads after every write). */
import { profileSummaryLine } from '@/domain';
import type { LocalDate } from '@/domain/types';

import { db, useLive } from '@/db';
import { agencyJobCount, getAgency, getRateProfile, listAgencies } from '@/db/repos/agencies';
import { enabledHolidaySet, listHolidays } from '@/db/repos/holidays';
import { listW2Sources } from '@/db/repos/w2';
import type { Agency, AppDb, W2Source } from '@/db/types';
import { localDateOf } from '@/services/time';

export interface AgencyListRow {
  agency: Agency;
  summary: string;
}

export interface AgencyList {
  agencies: AgencyListRow[];
  w2: W2Source[];
  archivedAgencies: AgencyListRow[];
  archivedW2: W2Source[];
}

/** S-08 sections (pure over the db: tested with makeTestDb). */
export function agencyList(d: AppDb): AgencyList {
  const all = listAgencies(d, { includeArchived: true }).map((agency) => ({ agency, summary: profileSummaryLine(getRateProfile(d, agency.id)) }));
  const w2 = listW2Sources(d, { includeArchived: true });
  return {
    agencies: all.filter((r) => !r.agency.archivedAt),
    archivedAgencies: all.filter((r) => r.agency.archivedAt),
    w2: w2.filter((w) => !w.archivedAt),
    archivedW2: w2.filter((w) => w.archivedAt),
  };
}

export function useAgencyList(): AgencyList {
  'use no memo';
  return useLive(() => agencyList(db), [], ['agencies', 'rate_profiles', 'w2_sources']);
}

/** Colours in use (a new agency / employer takes the first free one). */
export function usedColors(d: AppDb): string[] {
  return [...listAgencies(d).map((a) => a.color), ...listW2Sources(d).map((w) => w.color)];
}

export function useAgencyMeta(agencyId: number | null): { agency: Agency | null; jobCount: number } {
  'use no memo';
  return useLive(
    () => (agencyId == null ? { agency: null, jobCount: 0 } : { agency: getAgency(db, agencyId), jobCount: agencyJobCount(db, agencyId) }),
    [agencyId],
    ['agencies', 'jobs'],
  );
}

/** Enabled holidays (Weekend / holiday surcharge of the Rule preview) and the count of this year's for "Edit holidays (11 on)". */
export function useHolidays(year: number): { set: ReadonlySet<LocalDate>; enabledThisYear: number } {
  'use no memo';
  return useLive(
    () => ({
      set: enabledHolidaySet(db),
      enabledThisYear: listHolidays(db).filter((h) => h.enabled && h.date.startsWith(String(year))).length,
    }),
    [year],
    ['holidays'],
  );
}

export const todayLocal = (): LocalDate => localDateOf(new Date());
