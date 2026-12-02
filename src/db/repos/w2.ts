import { asc, eq, isNull, sql } from 'drizzle-orm';

import { jobs, w2Sources } from '../schema';
import type { AppDb, NewW2Source, Patch, W2Source } from '../types';

export function listW2Sources(db: AppDb, opts: { includeArchived?: boolean } = {}): W2Source[] {
  return db
    .select()
    .from(w2Sources)
    .where(opts.includeArchived ? undefined : isNull(w2Sources.archivedAt))
    .orderBy(asc(sql`lower(${w2Sources.name})`), asc(w2Sources.id))
    .all();
}

export function getW2Source(db: AppDb, id: number): W2Source | null {
  return db.select().from(w2Sources).where(eq(w2Sources.id, id)).get() ?? null;
}

export function createW2Source(db: AppDb, data: NewW2Source): number {
  return db.insert(w2Sources).values(data).returning({ id: w2Sources.id }).get().id;
}

/** A new wage applies to jobs closed later; closed W-2 jobs keep their wage snapshot. */
export function updateW2Source(db: AppDb, id: number, patch: Patch<NewW2Source>): void {
  db.update(w2Sources).set(patch).where(eq(w2Sources.id, id)).run();
}

export function archiveW2Source(db: AppDb, id: number, archivedAt: string | null): void {
  db.update(w2Sources).set({ archivedAt }).where(eq(w2Sources.id, id)).run();
}

/** Only while it has no job (else Archive). Returns false when refused. */
export function deleteW2Source(db: AppDb, id: number): boolean {
  const n = Number(db.select({ n: sql<number>`count(*)` }).from(jobs).where(eq(jobs.w2Id, id)).get()?.n ?? 0);
  if (n > 0) return false;
  db.delete(w2Sources).where(eq(w2Sources.id, id)).run();
  return true;
}
