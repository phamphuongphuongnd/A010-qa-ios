/** S-09 Save of a Rate profile, with the "Recalculate jobs on open invoices with the new rules?" choice (§3.1). */
import type { RateProfile } from '@/domain/types';

import { setRateProfile } from '@/db/repos/agencies';
import type { AppDb } from '@/db/types';

import { inTx, jobsOnDraftInvoices } from './invoicing';
import { recalculateJob } from './jobs';
import type { ServiceDeps } from './ports';

/** How many closed jobs the prompt is about (0 → save without asking). */
export function countJobsToRecalculate(db: AppDb, agencyId: number): number {
  return jobsOnDraftInvoices(db, agencyId).length;
}

/**
 * Saves the profile (validated). `recalculate: true` ([Recalculate]) bills every closed job on the agency's Draft
 * invoices again with the new rules (new Rule snapshot; a changed cycle may move it to another Draft). Jobs on sent
 * invoices never change. Returns how many jobs were recalculated.
 */
export function saveRateProfile(deps: ServiceDeps, agencyId: number, rules: RateProfile, opts: { recalculate: boolean }): number {
  return inTx(deps, (d) => {
    setRateProfile(d.db, agencyId, rules);
    if (!opts.recalculate) return 0;
    const list = jobsOnDraftInvoices(d.db, agencyId);
    for (const j of list) recalculateJob(d, j.id);
    return list.length;
  });
}
