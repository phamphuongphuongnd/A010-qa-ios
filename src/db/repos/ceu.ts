import { desc, eq } from 'drizzle-orm';

import { ceuEntries } from '../schema';
import type { AppDb, CeuEntry, NewCeuEntry, Patch } from '../types';

/** S-18: newest first. */
export function listCeuEntries(db: AppDb): CeuEntry[] {
  return db.select().from(ceuEntries).orderBy(desc(ceuEntries.date), desc(ceuEntries.id)).all();
}

export function getCeuEntry(db: AppDb, id: number): CeuEntry | null {
  return db.select().from(ceuEntries).where(eq(ceuEntries.id, id)).get() ?? null;
}

export function createCeuEntry(db: AppDb, data: NewCeuEntry): number {
  return db.insert(ceuEntries).values(data).returning({ id: ceuEntries.id }).get().id;
}

export function updateCeuEntry(db: AppDb, id: number, patch: Patch<NewCeuEntry>): void {
  db.update(ceuEntries).set(patch).where(eq(ceuEntries.id, id)).run();
}

export function deleteCeuEntry(db: AppDb, id: number): void {
  db.delete(ceuEntries).where(eq(ceuEntries.id, id)).run();
}
