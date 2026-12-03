import { db, getSetting, useLive } from '@/db';
import { getCeuEntry, listCeuEntries } from '@/db/repos/ceu';
import type { CeuCycle } from '@/db/repos/settings';
import type { CeuEntry } from '@/db/types';
import { localDateOf } from '@/services/time';

import { ceuProgress, defaultCycle, type CeuProgress } from './ceu';

export interface CeuLog {
  entries: CeuEntry[];
  cycle: CeuCycle;
  /** false = no cycle saved yet (the default is shown, "Set your cycle"). */
  cycleSet: boolean;
  progress: CeuProgress;
}

export function useCeuLog(): CeuLog {
  'use no memo';
  return useLive(
    () => {
      const saved = getSetting(db, 'ceuCycle');
      const cycle = saved ?? defaultCycle(localDateOf(new Date()));
      const entries = listCeuEntries(db);
      return { entries, cycle, cycleSet: !!saved, progress: ceuProgress(entries, cycle) };
    },
    [],
    ['ceu_entries', 'settings'],
  );
}

export function useCeuEntry(id: number | null): CeuEntry | null {
  'use no memo';
  return useLive(() => (id == null ? null : getCeuEntry(db, id)), [id], ['ceu_entries']);
}
