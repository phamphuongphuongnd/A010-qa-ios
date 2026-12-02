import { asc, eq, isNull, sql } from 'drizzle-orm';

import type { RateProfile } from '@/domain/types';

import { parseRateProfile } from '../rules';
import { agencies, jobs, rateProfiles } from '../schema';
import type { Agency, AppDb, NewAgency, Patch } from '../types';

export interface AgencyWithRules extends Agency {
  rules: RateProfile;
}

/** S-08 list / pickers: by name; archived ones only when asked. */
export function listAgencies(db: AppDb, opts: { includeArchived?: boolean } = {}): Agency[] {
  return db
    .select()
    .from(agencies)
    .where(opts.includeArchived ? undefined : isNull(agencies.archivedAt))
    .orderBy(asc(sql`lower(${agencies.name})`), asc(agencies.id))
    .all();
}

export function getAgency(db: AppDb, id: number): Agency | null {
  return db.select().from(agencies).where(eq(agencies.id, id)).get() ?? null;
}

/** The agency's current Rate profile (validated). Throws when the agency has none (never true after createAgency). */
export function getRateProfile(db: AppDb, agencyId: number): RateProfile {
  const row = db.select().from(rateProfiles).where(eq(rateProfiles.agencyId, agencyId)).get();
  if (!row) throw new Error(`Agency ${agencyId} has no rate profile`);
  return parseRateProfile(row.rules);
}

export function getAgencyWithRules(db: AppDb, id: number): AgencyWithRules | null {
  const a = getAgency(db, id);
  return a ? { ...a, rules: getRateProfile(db, id) } : null;
}

/** New agency + its Rate profile (validated) in one transaction. Returns the agency id. */
export function createAgency(db: AppDb, data: NewAgency, rules: RateProfile): number {
  const valid = parseRateProfile(rules);
  return db.transaction((tx) => {
    const { id } = tx.insert(agencies).values(data).returning({ id: agencies.id }).get();
    tx.insert(rateProfiles).values({ agencyId: id, rules: valid }).run();
    return id;
  });
}

export function updateAgency(db: AppDb, id: number, patch: Patch<NewAgency>): void {
  db.update(agencies).set(patch).where(eq(agencies.id, id)).run();
}

/**
 * Replaces the Rate profile (validated). Low level: past jobs keep their Rule snapshot; the "Recalculate jobs on open
 * invoices" choice is `saveRateProfile` in src/services.
 */
export function setRateProfile(db: AppDb, agencyId: number, rules: RateProfile): void {
  const valid = parseRateProfile(rules);
  db.update(rateProfiles)
    .set({ rules: valid, updatedAt: sql`(strftime('%Y-%m-%dT%H:%M:%SZ','now'))` })
    .where(eq(rateProfiles.agencyId, agencyId))
    .run();
}

export function archiveAgency(db: AppDb, id: number, archivedAt: string | null): void {
  db.update(agencies).set({ archivedAt }).where(eq(agencies.id, id)).run();
}

export function agencyJobCount(db: AppDb, id: number): number {
  const r = db.select({ n: sql<number>`count(*)` }).from(jobs).where(eq(jobs.agencyId, id)).get();
  return Number(r?.n ?? 0);
}

/** S-09 "Delete agency": only while it has no job (else Archive). Returns false when refused. */
export function deleteAgency(db: AppDb, id: number): boolean {
  if (agencyJobCount(db, id) > 0) return false;
  db.delete(agencies).where(eq(agencies.id, id)).run(); // the Rate profile goes with it (cascade)
  return true;
}
