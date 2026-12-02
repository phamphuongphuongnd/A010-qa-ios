
import { listAgencies } from '@/db/repos/agencies';
import { listCeuEntries } from '@/db/repos/ceu';
import { listHolidays, setHolidayEnabled } from '@/db/repos/holidays';
import { EMPTY_BUSINESS, getSettings, updateSettings } from '@/db/repos/settings';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { routes } from '@/routes';
import { engine } from '@/services/engine';

import { ceuFormOf, ceuProgress, ceuRow, defaultCycle, emptyCeuForm, formatCeus, progressShort, validateCeu, validateCycle } from '@/features/ceu/ceu';
import { finishOnboarding, onboardingReducer, showsSkip } from '@/features/onboarding/onboarding';
import { landAfterOnboarding, takeLanding } from '@/features/onboarding/landing';

import { versionText } from '../screens/AboutScreen';
import {
  backupDayText,
  businessFormOf,
  canDeleteAll,
  deleteEverything,
  loadSample,
  moreValues,
  removeSample,
  setAsideText,
  trimBusiness,
  validateBusiness,
} from '../data';
import { holidayYears, runStartupData } from '../startup';

jest.mock('@/db/client', () => ({ db: jest.requireActual('@/db/testing/testDb').makeTestDb(), DB_NAME: 'test.db' }));

const deps = (db: AppDb) => ({ db, engine, today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' });
const tId = (k: string) => k;

describe('S-01 onboarding', () => {
  it('pages: next / back / skip to page 3; Skip only on 1–2', () => {
    expect(onboardingReducer(0, { type: 'next' })).toBe(1);
    expect(onboardingReducer(2, { type: 'next' })).toBe(2);
    expect(onboardingReducer(0, { type: 'back' })).toBe(0);
    expect(onboardingReducer(0, { type: 'skip' })).toBe(2);
    expect([0, 1, 2].map((p) => showsSkip(p as 0 | 1 | 2))).toEqual([true, true, false]);
  });

  it('"Set up my first agency" → onboarded, lands on S-09 create; sample → §8 loaded, lands on Today', () => {
    const db = makeTestDb();
    expect(finishOnboarding(deps(db), 'first_agency')).toBe(routes.agencyNew({ firstRun: true }));
    expect(getSettings(db).onboarded).toBe(true);
    expect(listAgencies(db)).toHaveLength(0);

    const db2 = makeTestDb();
    expect(finishOnboarding(deps(db2), 'sample')).toBeNull();
    expect(getSettings(db2).sampleLoaded).toBe(true);
    expect(listAgencies(db2)).toHaveLength(3);
  });

  it('landing is taken once', () => {
    landAfterOnboarding(routes.agencyNew({ firstRun: true }));
    expect(takeLanding()).toBe('/agencies/new?firstRun=1');
    expect(takeLanding()).toBeNull();
  });
});

describe('S-18 CEU', () => {
  it('sample cycle 2024–2027 → 2.0 of 8.0 · PS 1.6 of 6.0 (§8)', () => {
    const db = makeTestDb();
    loadSample(deps(db), { tablesChanged: () => {} });
    const cycle = getSettings(db).ceuCycle!;
    const p = ceuProgress(listCeuEntries(db), cycle);
    expect([formatCeus(p.totalTenths), formatCeus(p.psTenths), p.percent]).toEqual(['2.0', '1.6', 25]);
    expect(progressShort(p, cycle)).toBe('2.0 of 8.0');
  });

  it('counts only courses inside the cycle; default cycle is 4 years from this one', () => {
    const c = defaultCycle('2026-12-02');
    expect(c).toEqual({ start: '2026-01-01', end: '2029-12-31', requiredTenths: 80, psRequiredTenths: 60 });
    const p = ceuProgress(
      [
        { date: '2025-12-31', ceusTenths: 10, category: 'PS' },
        { date: '2026-01-01', ceusTenths: 90, category: 'GS' },
      ],
      c,
    );
    expect(p).toMatchObject({ totalTenths: 90, psTenths: 0, totalShare: 1, percent: 100 });
  });

  it('S-18a form: title required, 0.1–10 with one decimal; round trip to the row', () => {
    const f = emptyCeuForm('2026-12-02');
    expect(Object.keys(validateCeu(f)).sort()).toEqual(['ceus', 'title']);
    expect(validateCeu({ ...f, title: 'Ethics', ceus: 0.65 }).ceus).toBeDefined();
    expect(validateCeu({ ...f, title: 'Ethics', ceus: 10.1 }).ceus).toBeDefined();
    expect(validateCeu({ ...f, title: 'Ethics', ceus: 0.6 })).toEqual({});
    const row = ceuRow({ ...f, title: ' Ethics ', ceus: 0.6, provider: ' ' });
    expect(row).toMatchObject({ title: 'Ethics', ceusTenths: 6, provider: null, category: 'PS' });
    expect(ceuFormOf({ id: 1, isSample: false, ...row }).ceus).toBe(0.6);
    expect(Object.keys(validateCycle({ start: '2026-01-01', end: '2025-01-01', required: 8, ps: 9 })).sort()).toEqual(['end', 'ps']);
  });
});

describe('S-19 / S-20 / S-23 / S-24', () => {
  it('More values, sample load and one-tap removal (PDFs too)', () => {
    const db = makeTestDb();
    const changed: string[] = [];
    const deleted: string[] = [];
    const env = { files: { deleteFile: (p: string) => deleted.push(p), deleteDir: () => {} }, tablesChanged: (t: readonly string[]) => changed.push(...t) };
    expect(moreValues(db)).toEqual({ payers: 0, setAside: null, lastBackup: null, theme: 'system', sampleLoaded: false });
    loadSample(deps(db), env);
    updateSettings(db, { lastBackupAt: '2026-12-01T21:30:00.000-08:00' });
    expect(moreValues(db)).toMatchObject({ payers: 4, setAside: '25% · 10%', lastBackup: 'Dec 1', sampleLoaded: true });
    removeSample(db, env);
    expect(listAgencies(db)).toHaveLength(0);
    expect(getSettings(db).sampleLoaded).toBe(false);
    expect(changed).toContain('agencies');
  });

  it('S-24: only the typed word unlocks it; everything goes, settings too (back to S-01)', () => {
    expect(['delete', 'DELETE ', 'DELET'].map(canDeleteAll)).toEqual([false, true, false]);
    const db = makeTestDb();
    loadSample(deps(db), { tablesChanged: () => {} });
    updateSettings(db, { onboarded: true });
    const dirs: string[] = [];
    deleteEverything(db, { files: { deleteFile: () => {}, deleteDir: (d) => dirs.push(d) }, tablesChanged: () => {} });
    expect(listAgencies(db)).toHaveLength(0);
    expect(getSettings(db).onboarded).toBe(false);
    expect(dirs).toEqual(['invoices']);
  });

  it('S-20: name required, EIN not an SSN, footer kept next to 1C fields', () => {
    const f = businessFormOf(EMPTY_BUSINESS);
    expect(f.invoiceFooter).toBe('');
    expect(Object.keys(validateBusiness(f, tId))).toEqual(['yourName']);
    const g = { ...f, yourName: 'Alex', ein: '123-45-6789', email: 'x' };
    expect(Object.keys(validateBusiness(g, tId)).sort()).toEqual(['ein', 'email']);
    expect(validateBusiness({ ...g, ein: '12-3456789', email: 'a@b.co' }, tId)).toEqual({});
    expect(trimBusiness({ ...f, yourName: ' Alex ', invoiceFooter: ' Thanks ' })).toMatchObject({ yourName: 'Alex', invoiceFooter: 'Thanks' });
    expect(businessFormOf({ ...EMPTY_BUSINESS, invoiceFooter: 'Thank you!' } as never).invoiceFooter).toBe('Thank you!');
  });

  it('small texts', () => {
    expect(setAsideText({ taxesPercent: 25, retirementPercent: null })).toBe('25%');
    expect(backupDayText(null)).toBeNull();
    expect(versionText('1.0.0', '7')).toBe('1.0.0 (7)');
    expect(versionText(null, null)).toBe('1.0.0');
  });
});

describe('app start', () => {
  it('adds last / this / next year federal holidays once, keeps the ones turned off', () => {
    const db = makeTestDb();
    const now = new Date(2026, 11, 2);
    expect(holidayYears(now)).toEqual([2025, 2026, 2027]);
    runStartupData(db, now);
    const all = listHolidays(db);
    expect(all).toHaveLength(33);
    setHolidayEnabled(db, all[0].id, false);
    runStartupData(db, now);
    expect(listHolidays(db)).toHaveLength(33);
    expect(listHolidays(db)[0].enabled).toBe(false);
  });
});
