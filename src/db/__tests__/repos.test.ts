import { sql } from 'drizzle-orm';

import { SAMPLE_AGENCIES } from '@/sample/sampleData';

import * as A from '../repos/agencies';
import * as C from '../repos/ceu';
import * as D from '../repos/data';
import * as H from '../repos/holidays';
import * as I from '../repos/invoices';
import * as J from '../repos/jobs';
import * as S from '../repos/settings';
import * as W from '../repos/w2';
import { makeTestDb } from '../testing/testDb';
import type { AppDb } from '../types';

const RULES = SAMPLE_AGENCIES.lakeside.rules;
let db: AppDb;

beforeEach(() => {
  db = makeTestDb();
});

describe('migration', () => {
  it('creates every table on an empty database', () => {
    const names = db
      .all<{ name: string }>(sql`select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '__drizzle%'`)
      .map((r) => r.name)
      .sort();
    expect(names).toEqual([...D.TABLE_NAMES].sort());
  });

  it('acts like expo-sqlite on a nested transaction', () => {
    expect(() => db.transaction(() => db.transaction(() => 1))).toThrow(/within a transaction/);
  });
});

describe('agencies + Rate profiles', () => {
  it('creates an agency with its validated profile; refuses a bad one; deletes only without jobs', () => {
    const id = A.createAgency(db, { name: 'Lakeside Interpreting', color: 'blue', billingEmail: 'b@x.example' }, RULES);
    expect(A.getAgencyWithRules(db, id)).toMatchObject({ name: 'Lakeside Interpreting', isPortal: false, isSample: false, rules: RULES });
    expect(() => A.createAgency(db, { name: 'Bad', color: 'red' }, { ...RULES, minimumMinutes: -1 })).toThrow(/minimumMinutes/);
    expect(A.listAgencies(db)).toHaveLength(1);
    A.setRateProfile(db, id, { ...RULES, baseRateCents: 6000 });
    expect(A.getRateProfile(db, id).baseRateCents).toBe(6000);
    A.archiveAgency(db, id, '2026-12-02T10:00:00Z');
    expect(A.listAgencies(db)).toHaveLength(0);
    expect(A.listAgencies(db, { includeArchived: true })).toHaveLength(1);
    J.insertJob(db, { agencyId: id, type: 'medical', bookedStart: '2026-11-17T09:00', bookedEnd: '2026-11-17T10:00' });
    expect(A.deleteAgency(db, id)).toBe(false);
    const other = A.createAgency(db, { name: 'Other', color: 'red' }, RULES);
    expect(A.deleteAgency(db, other)).toBe(true);
    expect(() => A.getRateProfile(db, other)).toThrow(/no rate profile/);
  });

  it('W-2 employers: list, archive, delete only without jobs', () => {
    const id = W.createW2Source(db, { name: 'SignLink VRS', color: 'gray', wageCents: 3200 });
    W.updateW2Source(db, id, { wageCents: 3300 });
    expect(W.getW2Source(db, id)!.wageCents).toBe(3300);
    J.insertJob(db, { w2Id: id, type: 'vri', bookedStart: '2026-11-22T18:00', bookedEnd: '2026-11-22T22:00' });
    expect(W.deleteW2Source(db, id)).toBe(false);
    W.archiveW2Source(db, id, '2026-12-01T00:00:00Z');
    expect(W.listW2Sources(db)).toHaveLength(0);
  });
});

describe('jobs', () => {
  it('lists by date range, needs closing (overnight end = next day), expenses, duplicate Job #', () => {
    const a = A.createAgency(db, { name: 'L', color: 'blue' }, RULES);
    const j1 = J.insertJob(db, { agencyId: a, jobNo: 'LKS-55790', type: 'community', bookedStart: '2026-12-01T10:00', bookedEnd: '2026-12-01T12:00' }, [
      { kind: 'parking', amountCents: 1200, reimbursable: true, note: 'garage' },
    ]);
    J.insertJob(db, { agencyId: a, type: 'medical', bookedStart: '2026-12-01T22:00', bookedEnd: '2026-12-01T02:00' });
    J.insertJob(db, { agencyId: a, type: 'medical', bookedStart: '2026-12-02T13:00', bookedEnd: '2026-12-02T15:00' });
    expect(J.listNeedsClosing(db, '2026-12-02T10:00').map((j) => j.id)).toEqual([j1, j1 + 1]);
    expect(J.listNeedsClosing(db, '2026-12-02T01:00').map((j) => j.id)).toEqual([j1]);
    expect(J.listJobs(db, { from: '2026-12-02', to: '2026-12-02' })).toHaveLength(1);
    expect(J.listJobs(db, {}, 'asc')[0].id).toBe(j1);
    expect(J.getJobWithExpenses(db, j1)!.expenses).toEqual([expect.objectContaining({ kind: 'parking', amountCents: 1200, reimbursable: true, note: 'garage' })]);
    J.replaceExpenses(db, j1, []);
    expect(J.listExpenses(db, j1)).toHaveLength(0);
    expect(J.findJobByNumber(db, a, 'LKS-55790')?.id).toBe(j1);
    expect(J.findJobByNumber(db, a, 'LKS-55790', j1)).toBeNull();
    expect(J.effectiveEnd('2026-11-30T22:00', '2026-11-30T02:00')).toBe('2026-12-01T02:00');
  });

  it('recent page for S-07 Past / All: the newest jobs rounded out to whole days', () => {
    const a = A.createAgency(db, { name: 'Lakeside', color: 'blue' }, RULES);
    const at = (d: string, h: string) => J.insertJob(db, { agencyId: a, type: 'medical', bookedStart: `${d}T${h}`, bookedEnd: `${d}T23:00` });
    at('2026-11-01', '09:00');
    at('2026-11-02', '09:00');
    at('2026-11-02', '13:00');
    at('2026-11-03', '09:00');
    const days = (count: number) => J.listRecentJobItems(db, count).map((j) => j.bookedStart);
    expect(days(1)).toEqual(['2026-11-03T09:00']);
    // The 2nd newest falls on Nov 2: both Nov 2 jobs come, newest first.
    expect(days(2)).toEqual(['2026-11-03T09:00', '2026-11-02T13:00', '2026-11-02T09:00']);
    expect(days(4)).toEqual(J.listJobItems(db).map((j) => j.bookedStart));
    // More than there are → all of them.
    expect(days(250)).toHaveLength(4);
  });

  it('suggests the last miles logged at a location', () => {
    const a = A.createAgency(db, { name: 'L', color: 'blue' }, RULES);
    J.insertJob(db, { agencyId: a, type: 'medical', location: 'Downtown clinic', status: 'completed', milesTenths: 120, bookedStart: '2026-11-17T09:00', bookedEnd: '2026-11-17T10:00' });
    J.insertJob(db, { agencyId: a, type: 'medical', location: 'Downtown clinic', status: 'completed', milesTenths: 140, bookedStart: '2026-11-24T09:00', bookedEnd: '2026-11-24T10:00' });
    expect(J.lastMilesAt(db, 'Downtown clinic')).toBe(140);
    expect(J.lastMilesAt(db, 'Elsewhere')).toBeNull();
  });
});

describe('invoices (raw)', () => {
  it('display number with revision; paid totals; line notes trimmed to 200', () => {
    const a = A.createAgency(db, { name: 'L', color: 'blue' }, RULES);
    const id = I.insertInvoice(db, { agencyId: a, kind: 'invoice', periodStart: '2026-11-02', periodEnd: '2026-11-15', number: 'LKS-100', status: 'sent', totalCents: 84750 });
    expect(I.displayNumber({ number: 'LKS-100', revision: 0 })).toBe('LKS-100');
    expect(I.displayNumber({ number: 'LKS-100', revision: 2 })).toBe('LKS-100-R2');
    expect(I.displayNumber({ number: null, revision: 0 })).toBeNull();
    I.replaceInvoiceLines(db, id, [{ group: 'service', amountCents: 84750, minutes: 120, rateCents: 6000, tags: ['minimum'], sort: 0 }]);
    const [line] = I.listInvoiceLines(db, id);
    I.setLineNote(db, line.id, `  ${'x'.repeat(250)}  `);
    expect(I.listInvoiceLines(db, id)[0].note).toHaveLength(200);
    I.setLineNote(db, line.id, '   ');
    expect(I.listInvoiceLines(db, id)[0].note).toBeNull();
    expect(I.getInvoiceWithPaid(db, id)!.paidCents).toBe(0);
    I.deleteInvoiceRow(db, id);
    expect(I.listInvoiceLines(db, id)).toHaveLength(0);
  });
});

describe('holidays, settings, CEU', () => {
  it('federal holidays on their dates (Thanksgiving 2026 = Nov 26); user choices kept', () => {
    const list = H.usFederalHolidays(2026);
    expect(list.find((h) => h.name === 'Thanksgiving Day')!.date).toBe('2026-11-26');
    expect(list.find((h) => h.name === 'Memorial Day')!.date).toBe('2026-05-25');
    expect(list.find((h) => h.name === 'Martin Luther King Jr. Day')!.date).toBe('2026-01-19');
    expect(list.find((h) => h.name === 'Labor Day')!.date).toBe('2026-09-07');
    expect(H.usFederalHolidays(2027).find((h) => h.name === 'Thanksgiving Day')!.date).toBe('2027-11-25');
    H.ensureFederalHolidays(db, [2026]);
    const thanks = H.listHolidays(db).find((h) => h.date === '2026-11-26')!;
    H.setHolidayEnabled(db, thanks.id, false);
    expect(H.ensureFederalHolidays(db, [2026, 2027])).toBe(11); // only 2027's were missing
    expect(H.ensureFederalHolidays(db, [2026, 2027])).toBe(0); // app start with nothing missing: no write
    expect(H.enabledHolidaySet(db).has('2026-11-26')).toBe(false);
    expect(H.enabledHolidaySet(db).has('2027-11-25')).toBe(true);
    H.addHoliday(db, '2026-11-27', 'Day after Thanksgiving');
    expect(H.enabledHolidaySet(db).has('2026-11-27')).toBe(true);
    expect(H.listHolidays(db)).toHaveLength(23);
  });

  it('settings: defaults, partial writes, a bad value falls back to the default', () => {
    expect(S.getSettings(db)).toEqual(S.DEFAULT_SETTINGS);
    S.updateSettings(db, { theme: 'dark', setAside: { taxesPercent: 25, retirementPercent: null } });
    expect(S.getSetting(db, 'theme')).toBe('dark');
    expect(S.getSetting(db, 'setAside')).toEqual({ taxesPercent: 25, retirementPercent: null });
    db.run(sql`update settings set value = 'not json' where key = 'theme'`);
    expect(S.getSetting(db, 'theme')).toBe('system');
  });

  it('CEU entries newest first', () => {
    C.createCeuEntry(db, { title: 'Vicarious Trauma Workshop', date: '2025-03-03', ceusTenths: 4, category: 'GS' });
    const id = C.createCeuEntry(db, { title: 'Ethics', date: '2026-10-14', ceusTenths: 6, category: 'PS' });
    expect(C.listCeuEntries(db)[0].id).toBe(id);
    C.updateCeuEntry(db, id, { ceusTenths: 7 });
    expect(C.getCeuEntry(db, id)!.ceusTenths).toBe(7);
    C.deleteCeuEntry(db, id);
    expect(C.listCeuEntries(db)).toHaveLength(1);
  });
});

describe('backup dump / restore / delete all', () => {
  it('round-trips every table and deletes the PDF folder', () => {
    const a = A.createAgency(db, { name: 'L', color: 'blue' }, RULES);
    const inv = I.insertInvoice(db, { agencyId: a, kind: 'invoice', periodStart: '2026-11-16', periodEnd: '2026-11-29' });
    J.insertJob(db, { agencyId: a, type: 'medical', bookedStart: '2026-11-17T09:00', bookedEnd: '2026-11-17T10:00', invoiceId: inv }, [{ kind: 'tolls', amountCents: 300, reimbursable: true }]);
    S.updateSettings(db, { theme: 'light' });
    const dump = D.dumpAll(db);
    // Raw SQL dump = the query builder's rows (booleans, JSON, nulls; same key order).
    for (const name of D.TABLE_NAMES) {
      const built = db.select().from(D.TABLES[name]).all();
      expect(dump[name]).toEqual(built);
      expect(dump[name].map((r) => Object.keys(r))).toEqual(built.map((r) => Object.keys(r)));
    }
    expect(dump.jobs.length + dump.expenses.length + dump.settings.length).toBeGreaterThan(2);

    const deleted: string[] = [];
    D.deleteAllData(db, { deleteFile: () => undefined, deleteDir: (p) => deleted.push(p) });
    expect(deleted).toEqual(['invoices']);
    expect(Object.values(D.dumpAll(db)).every((rows) => rows.length === 0)).toBe(true);

    D.replaceAllData(db, dump);
    expect(D.dumpAll(db)).toEqual(dump);
  });
});
