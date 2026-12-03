import { eq, sql } from 'drizzle-orm';

import type { RateProfile } from '@/domain/types';

import { mapperOf, rawAll, rawGet, rawValue } from '../raw';
import { parseRateProfile } from '../rules';
import { readStoredRateProfile } from '../rulesRead';
import { agencies, jobs, rateProfiles } from '../schema';
import type { Agency, AppDb, NewAgency, Patch } from '../types';

export interface AgencyWithRules extends Agency {
  rules: RateProfile;
}

/** S-08 list / pickers: by name; archived ones only when asked. */
export function listAgencies(db: AppDb, opts: { includeArchived?: boolean } = {}): Agency[] {
  // Raw SQL (perf2): every tab reads this on open; the query builder cost more than the query on the A13.
  return rawAll(db, `select * from agencies${opts.includeArchived ? '' : ' where archived_at is null'} order by lower(name), id`, [], mapAgency);
}

const mapAgency = mapperOf(agencies);

export function getAgency(db: AppDb, id: number): Agency | null {
  return rawGet(db, 'select * from agencies where id = ?', [id], mapAgency);
}

/**
 * Profiles by their stored JSON text (parsed once per distinct profile, not on every job close — each Recalculate /
 * close read it several times). Callers get a deep copy, so editing one never touches the cache.
 */
const parsed = new Map<string, RateProfile>();

/**
 * The agency's current Rate profile. Throws when the agency has none (never true after createAgency). perf3: no zod
 * here — every write path validated it (createAgency / updateRateProfile, restore); see ../rulesRead.ts.
 */
export function getRateProfile(db: AppDb, agencyId: number): RateProfile {
  const rules = rawValue<string>(db, 'select rules from rate_profiles where agency_id = ?', [agencyId]);
  if (rules === undefined) throw new Error(`Agency ${agencyId} has no rate profile`);
  let p = parsed.get(rules);
  if (!p) {
    p = readStoredRateProfile(rules);
    if (parsed.size >= 64) parsed.clear();
    parsed.set(rules, p);
  }
  return structuredClone(p);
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
