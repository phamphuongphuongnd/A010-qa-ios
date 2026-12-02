/**
 * S-09 Save / Archive / Delete and S-10 W-2 employer writes. The Rate profile goes through 1C's `saveRateProfile`
 * (the "Recalculate jobs on open invoices with the new rules?" choice, §3.1).
 */
import { parseRateProfile } from '@/db/rules';
import { agencyJobCount, archiveAgency, createAgency, deleteAgency, updateAgency } from '@/db/repos/agencies';
import { archiveW2Source, createW2Source, deleteW2Source, updateW2Source } from '@/db/repos/w2';
import { countJobsToRecalculate, saveRateProfile } from '@/services/rates';
import type { ServiceDeps } from '@/services/ports';

import type { AgencyDraft, AgencyFields } from './draft';

const opt = (s: string) => (s.trim() ? s.trim() : null);

export function agencyRow(f: AgencyFields) {
  return {
    name: f.name.trim(),
    color: f.color,
    billingEmail: opt(f.billingEmail),
    billingAddress: opt(f.billingAddress),
    contactName: opt(f.contactName),
    contactPhone: opt(f.contactPhone),
    isPortal: f.isPortal,
  };
}

/** How many closed jobs the Recalculate question is about (0 → save without asking). */
export function jobsToRecalculate(deps: Pick<ServiceDeps, 'db'>, agencyId: number | null): number {
  return agencyId == null ? 0 : countJobsToRecalculate(deps.db, agencyId);
}

/** Creates (agencyId null) or updates the agency + its Rate profile. Returns the agency id. */
export function saveAgency(deps: ServiceDeps, agencyId: number | null, draft: AgencyDraft, opts: { recalculate: boolean } = { recalculate: false }): number {
  const rules = parseRateProfile(draft.rules);
  if (agencyId == null) return createAgency(deps.db, agencyRow(draft.fields), rules);
  updateAgency(deps.db, agencyId, agencyRow(draft.fields));
  saveRateProfile(deps, agencyId, rules, opts);
  return agencyId;
}

export const hasJobs = (deps: Pick<ServiceDeps, 'db'>, agencyId: number) => agencyJobCount(deps.db, agencyId) > 0;

export function setAgencyArchived(deps: Pick<ServiceDeps, 'db' | 'nowIso'>, agencyId: number, archived: boolean): void {
  archiveAgency(deps.db, agencyId, archived ? (deps.nowIso?.() ?? new Date().toISOString()) : null);
}

export const removeAgency = (deps: Pick<ServiceDeps, 'db'>, agencyId: number) => deleteAgency(deps.db, agencyId);

// ---------------------------------------------------------------------------
// S-10 W-2 employer
// ---------------------------------------------------------------------------

export interface W2Form {
  name: string;
  color: string;
  wageCents: number | null;
  note: string;
}

export function saveW2(deps: Pick<ServiceDeps, 'db'>, w2Id: number | null, f: W2Form): number {
  const row = { name: f.name.trim(), color: f.color, wageCents: f.wageCents ?? 0, note: opt(f.note) };
  if (w2Id == null) return createW2Source(deps.db, row);
  updateW2Source(deps.db, w2Id, row);
  return w2Id;
}

export function setW2Archived(deps: Pick<ServiceDeps, 'db' | 'nowIso'>, w2Id: number, archived: boolean): void {
  archiveW2Source(deps.db, w2Id, archived ? (deps.nowIso?.() ?? new Date().toISOString()) : null);
}

export const removeW2 = (deps: Pick<ServiceDeps, 'db'>, w2Id: number) => deleteW2Source(deps.db, w2Id);
