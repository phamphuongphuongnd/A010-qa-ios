/**
 * S-02 Today on the §8 sample at Wed Dec 2, 2026 10:00 AM (product.md §8.3 "Today mong đợi"): Needs closing 2 · Today 1 ·
 * Ready to send 2 · Overdue 1 · Set-aside $328.13 of $937.50; estimates on the cards (mockup 02 / 06).
 */
import { formatUsd } from '@/domain';

import { createAgency } from '@/db/repos/agencies';
import { getSettings, updateSettings } from '@/db/repos/settings';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { loadSampleData } from '@/sample/load';
import { SAMPLE_AGENCIES, SAMPLE_NOW, SAMPLE_TODAY } from '@/sample/sampleData';
import { engine } from '@/services/engine';
import { createJob } from '@/services/jobs';
import type { ServiceDeps } from '@/services/ports';

import { makeAmountReader } from '../../jobs/model';
import { daysSince, todayModel } from '../today';

let db: AppDb;
let deps: ServiceDeps;

beforeEach(() => {
  db = makeTestDb();
  deps = { db, engine, today: () => SAMPLE_TODAY, nowIso: () => '2026-12-02T15:00:00Z' };
});

describe('Today with the sample data', () => {
  beforeEach(() => {
    loadSampleData(deps);
  });

  it('matches §8.3', () => {
    const m = todayModel(db, SAMPLE_NOW, new Date('2026-12-02T18:00:00Z'));
    expect(m.hasPayers && m.hasJobs && m.sampleLoaded).toBe(true);
    expect(m.backupDays).toBeNull(); // no backup nag while the sample is loaded
    expect(m.needsClosing.map((j) => [j.bookedStart, j.jobNo])).toEqual([
      ['2026-12-01T10:00', 'LKS-55790'],
      ['2026-12-02T08:00', null],
    ]);
    expect(m.today.map((j) => j.jobNo)).toEqual(['LKS-55821']);
    expect(m.next.map((j) => j.bookedStart)).toEqual(['2026-12-03T09:00', '2026-12-05T08:00']);
    expect(m.nextMore).toBe(false);
    expect(m.invoices.map((i) => [i.agencyName, i.status, formatUsd(i.amountCents), i.number, i.daysOverdue])).toEqual([
      ['Lakeside Interpreting', 'ready_to_send', '$978.00', null, 0],
      ['Metro Legal Language Services', 'ready_to_send', '$1,076.42', null, 0],
      ['Metro Legal Language Services', 'overdue', '$637.50', 'MLLS-6', 16],
    ]);
    expect(m.setAside?.result).toEqual({ receivedCents: 93750, taxesCents: 23438, retirementCents: 9375, totalCents: 32813 });
  });

  it('card amounts: estimates for upcoming, totals for closed (mockup S-02 / S-07)', () => {
    const m = todayModel(db, SAMPLE_NOW);
    const amount = makeAmountReader(db);
    expect(m.needsClosing.map((j) => amount(j))).toEqual([
      { cents: 11000, est: true },
      { cents: 4500, est: true },
    ]);
    expect(amount(m.today[0]!)).toEqual({ cents: 12000, est: true });
    expect(m.next.map((j) => amount(j))).toEqual([
      { cents: 25500, est: true },
      { cents: 12800, est: true },
    ]);
  });

  it('no set-aside percents → the "Set your set-aside %" prompt', () => {
    updateSettings(db, { setAside: { taxesPercent: null, retirementPercent: null } });
    expect(todayModel(db, SAMPLE_NOW).setAside).toBeNull();
  });
});

describe('Today empty states and backup reminder', () => {
  it('no agency / agency without jobs', () => {
    expect(todayModel(db, SAMPLE_NOW)).toMatchObject({ hasPayers: false, hasJobs: false, invoices: [], needsClosing: [] });
    createAgency(db, { name: 'Lakeside Interpreting', color: 'blue' }, SAMPLE_AGENCIES.lakeside.rules);
    expect(todayModel(db, SAMPLE_NOW)).toMatchObject({ hasPayers: true, hasJobs: false });
  });

  it('asks for a backup after 30 days (counted from the first job when never backed up)', () => {
    const a = createAgency(db, { name: 'Lakeside Interpreting', color: 'blue' }, SAMPLE_AGENCIES.lakeside.rules);
    createJob(deps, { agencyId: a, type: 'medical', bookedStart: '2026-12-03T09:00', bookedEnd: '2026-12-03T11:00' });
    expect(todayModel(db, SAMPLE_NOW, new Date()).backupDays).toBeNull();
    const later = new Date(Date.now() + 40 * 86_400_000);
    const m = todayModel(db, SAMPLE_NOW, later);
    expect(m.backupDays).toBeGreaterThan(30);
    expect(m.neverBackedUp).toBe(true);
    updateSettings(db, { lastBackupAt: new Date(later.getTime() - 34 * 86_400_000).toISOString() });
    expect(todayModel(db, SAMPLE_NOW, later)).toMatchObject({ backupDays: 34, neverBackedUp: false });
    updateSettings(db, { lastBackupAt: new Date(later.getTime() - 3 * 86_400_000).toISOString() });
    expect(todayModel(db, SAMPLE_NOW, later).backupDays).toBeNull();
    expect(getSettings(db).sampleLoaded).toBe(false);
  });

  it('daysSince', () => {
    expect(daysSince('2026-11-01T00:00:00Z', new Date('2026-12-02T12:00:00Z'))).toBe(31);
    expect(daysSince('bad', new Date())).toBe(0);
  });
});
