import { and, eq, gte, isNotNull, lte, ne } from 'drizzle-orm';

import type { JobInput } from '@/domain/types';

import { createAgency, listAgencies } from '@/db/repos/agencies';
import { listCeuEntries } from '@/db/repos/ceu';
import { dumpAll, TABLE_NAMES } from '@/db/repos/data';
import { displayNumber, listInvoiceLines, listInvoices, type InvoiceWithPaid } from '@/db/repos/invoices';
import { listJobs, listNeedsClosing } from '@/db/repos/jobs';
import { listPayments, paymentsReceivedBetween } from '@/db/repos/payments';
import { DEFAULT_SETTINGS, getSettings, updateSettings } from '@/db/repos/settings';
import { listW2Sources } from '@/db/repos/w2';
import { jobs } from '@/db/schema';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { invoiceStatus, outstandingSummary } from '@/services/invoicing';
import { createJob } from '@/services/jobs';
import type { ServiceDeps } from '@/services/ports';
import { engine as realEngine } from '@/services/engine';
import { makeFakeEngine } from '@/services/testing/fakeEngine';

import { loadSampleData, removeSampleData } from '../load';
import { SAMPLE_AGENCIES, SAMPLE_BUSINESS, SAMPLE_JOBS, SAMPLE_NOW, SAMPLE_TODAY } from '../sampleData';

/**
 * Run twice: with a table engine (each §8.2 job bills its expected total — checks grouping, statuses and sums alone) and
 * with the real engine of src/domain (the same expectations then check the billing math end to end).
 */
const EXPECTED = new Map(SAMPLE_JOBS.map((j) => [j.bookedStart, j.expectCents])); // booked starts are unique in §8.2
const tableEngine = () => makeFakeEngine({ totalFor: (job: JobInput) => EXPECTED.get(job.bookedStart) });

let db: AppDb;
let deps: ServiceDeps;

beforeEach(() => {
  db = makeTestDb();
  deps = { db, engine: tableEngine(), today: () => SAMPLE_TODAY, nowIso: () => '2026-12-02T15:00:00Z' };
});

function byAgency(name: string): InvoiceWithPaid[] {
  const a = listAgencies(db).find((x) => x.name === name)!;
  return listInvoices(db, { agencyId: a.id }).sort((x, y) => (x.periodStart < y.periodStart ? -1 : 1));
}

describe.each([
  ['table engine', tableEngine],
  ['real engine (src/domain)', () => realEngine],
])('sample data (product.md §8) — %s', (_name, makeEngine) => {
  beforeEach(() => {
    deps = { ...deps, engine: makeEngine() };
  });

  it('loads agencies, rules, the W-2 employer, settings and CEUs', () => {
    expect(loadSampleData(deps)).toBe(true);
    expect(listAgencies(db).map((a) => [a.name, a.isPortal, a.isSample])).toEqual([
      ['Bridge Access Network', true, true],
      ['Lakeside Interpreting', false, true],
      ['Metro Legal Language Services', false, true],
    ]);
    expect(listW2Sources(db)).toEqual([expect.objectContaining({ name: 'SignLink VRS', wageCents: 3200, isSample: true })]);
    const s = getSettings(db);
    expect(s.business.yourName).toBe('Alex Rivera');
    expect(s.business.businessName).toBe('Rivera Interpreting LLC');
    expect(s.business.credentials).toBe('NIC, RID #00000');
    expect(s.setAside).toEqual({ taxesPercent: 25, retirementPercent: 10 });
    expect(s).toMatchObject({ onboarded: true, sampleLoaded: true });
    const ceus = listCeuEntries(db);
    expect(ceus.map((c) => c.title)).toEqual(['Ethics in Medical Settings', 'Legal Interpreting Foundations', 'Vicarious Trauma Workshop']);
    expect(ceus.reduce((n, c) => n + c.ceusTenths, 0)).toBe(20);
    expect(ceus.filter((c) => c.category === 'PS').reduce((n, c) => n + c.ceusTenths, 0)).toBe(16);
    expect(loadSampleData(deps)).toBe(false); // once
  });

  it('builds the §8.3 invoices with their numbers, statuses, totals and payments (Dec 2, 2026)', () => {
    loadSampleData(deps);
    const lks = byAgency('Lakeside Interpreting');
    expect(lks).toHaveLength(2);
    const [lks100, lksDraft] = lks;
    expect(displayNumber(lks100)).toBe('LKS-100');
    expect(lks100).toMatchObject({ periodStart: '2026-11-02', periodEnd: '2026-11-15', totalCents: 84750, paidCents: 72750, issuedOn: '2026-11-16', dueOn: '2026-12-16' });
    expect(listInvoiceLines(db, lks100.id)).toHaveLength(6);
    expect(invoiceStatus(lks100, lks100.paidCents, SAMPLE_TODAY)).toBe('partially_paid');
    expect(listPayments(db, lks100.id)).toEqual([expect.objectContaining({ receivedOn: '2026-11-28', amountCents: 72750, method: 'direct_deposit' })]);
    // The $120.00 shortfall matches the Nov 9 no-show line exactly.
    expect(listInvoiceLines(db, lks100.id).filter((l) => l.amountCents === 12000 && l.tags.includes('no_show'))).toHaveLength(1);

    expect(lksDraft).toMatchObject({ periodStart: '2026-11-16', periodEnd: '2026-11-29', number: null, status: 'draft', totalCents: 97800 });
    expect(invoiceStatus(lksDraft, 0, SAMPLE_TODAY)).toBe('ready_to_send');
    expect(listJobs(db, { statuses: ['completed', 'cancelled', 'no_show'] }).filter((j) => j.invoiceId === lksDraft.id)).toHaveLength(7); // L6 not on it

    const [mlls6, metroNov, metroDec] = byAgency('Metro Legal Language Services');
    expect(displayNumber(mlls6)).toBe('MLLS-6');
    expect(mlls6).toMatchObject({ periodStart: '2026-10-01', periodEnd: '2026-10-31', totalCents: 63750, paidCents: 0, issuedOn: '2026-11-01', dueOn: '2026-11-16' });
    expect(listInvoiceLines(db, mlls6.id)).toHaveLength(3);
    expect(invoiceStatus(mlls6, 0, SAMPLE_TODAY)).toBe('overdue');
    expect((Date.parse(SAMPLE_TODAY) - Date.parse(mlls6.dueOn!)) / 86_400_000).toBe(16);
    expect(metroNov).toMatchObject({ periodStart: '2026-11-01', periodEnd: '2026-11-30', status: 'draft', totalCents: 107642 });
    expect(invoiceStatus(metroNov, 0, SAMPLE_TODAY)).toBe('ready_to_send');
    expect(metroDec).toMatchObject({ periodStart: '2026-12-01', periodEnd: '2026-12-31', status: 'draft', totalCents: 19957 });
    expect(invoiceStatus(metroDec, 0, SAMPLE_TODAY)).toBe('draft');

    const [bridgeA, bridgeB] = byAgency('Bridge Access Network');
    expect(bridgeA).toMatchObject({ kind: 'reconciliation', periodStart: '2026-11-01', periodEnd: '2026-11-15', totalCents: 21000, paidCents: 21000 });
    expect(listInvoiceLines(db, bridgeA.id)).toHaveLength(2);
    expect(invoiceStatus(bridgeA, bridgeA.paidCents, SAMPLE_TODAY)).toBe('paid');
    expect(listPayments(db, bridgeA.id)[0]).toMatchObject({ receivedOn: '2026-11-30', amountCents: 21000 });
    expect(bridgeB).toMatchObject({ kind: 'reconciliation', periodStart: '2026-11-16', periodEnd: '2026-11-30', status: 'submitted', submittedOn: '2026-12-01', totalCents: 29850 });
    expect(invoiceStatus(bridgeB, 0, SAMPLE_TODAY)).toBe('submitted');

    expect(listInvoices(db).every((i) => i.isSample)).toBe(true);
  });

  it('matches the Today, Set-aside and Reports figures of §8.3', () => {
    loadSampleData(deps);
    expect(listNeedsClosing(db, SAMPLE_NOW).map((j) => j.bookedStart)).toEqual(['2026-12-01T10:00', '2026-12-02T08:00']);
    const todayJobs = listJobs(db, { from: SAMPLE_TODAY, to: SAMPLE_TODAY, statuses: ['upcoming'] }).filter((j) => j.bookedStart > SAMPLE_NOW);
    expect(todayJobs.map((j) => j.jobNo)).toEqual(['LKS-55821']);
    const ready = listInvoices(db).filter((i) => invoiceStatus(i, i.paidCents, SAMPLE_TODAY) === 'ready_to_send');
    expect(ready).toHaveLength(2);
    expect(listInvoices(db).filter((i) => invoiceStatus(i, i.paidCents, SAMPLE_TODAY) === 'overdue')).toHaveLength(1);
    expect(outstandingSummary(db, SAMPLE_TODAY)).toEqual({ outstandingCents: 105600, overdueCents: 63750 });

    // Set-aside, last 30 days (= November): received $937.50.
    expect(paymentsReceivedBetween(db, '2026-11-01', '2026-11-30').reduce((n, p) => n + p.amountCents, 0)).toBe(93750);

    // Reports, November by job date.
    const nov = db
      .select()
      .from(jobs)
      .where(and(gte(jobs.bookedStart, '2026-11-01T00:00'), lte(jobs.bookedStart, '2026-11-30T23:59'), ne(jobs.status, 'upcoming')))
      .all();
    const agencyName = new Map(listAgencies(db).map((a) => [a.id, a.name]));
    const sumBy = (name: string) => nov.filter((j) => agencyName.get(j.agencyId!) === name).reduce((n, j) => n + j.totalCents, 0);
    expect(sumBy('Lakeside Interpreting')).toBe(182550);
    expect(sumBy('Metro Legal Language Services')).toBe(107642);
    expect(sumBy('Bridge Access Network')).toBe(50850);
    expect(nov.filter((j) => j.agencyId !== null).reduce((n, j) => n + j.totalCents, 0)).toBe(341042);
    expect(nov.filter((j) => j.w2Id !== null).reduce((n, j) => n + j.totalCents, 0)).toBe(38400);
    expect(nov.filter((j) => j.agencyId !== null).reduce((n, j) => n + j.milesTenths, 0)).toBe(2060);
    const cancelled = nov.filter((j) => j.status === 'cancelled');
    expect(cancelled).toHaveLength(4);
    expect(cancelled.filter((j) => j.billing?.billable)).toHaveLength(3);
    expect(nov.filter((j) => j.status === 'no_show')).toHaveLength(2);
  });

  it('closed sample jobs carry the Rule snapshot of their agency', () => {
    loadSampleData(deps);
    const closed = db.select().from(jobs).where(isNotNull(jobs.agencyId)).all().filter((j) => j.status !== 'upcoming');
    for (const j of closed) expect(j.ruleSnapshot?.version).toBe(1);
    const lakesideId = listAgencies(db).find((a) => a.name === 'Lakeside Interpreting')!.id;
    const l1 = db.select().from(jobs).where(and(eq(jobs.agencyId, lakesideId), eq(jobs.bookedStart, '2026-11-17T09:00'))).get()!;
    expect(l1.ruleSnapshot).toEqual(SAMPLE_AGENCIES.lakeside.rules);
    expect(l1).toMatchObject({ milesTenths: 120, actualEnd: '2026-11-17T10:10', totalCents: 12000 });
  });

  it('Remove sample data deletes every sample row (and what was added to sample payers), keeps the user’s own data', () => {
    const mine = createAgency(db, { name: 'My Agency', color: 'green' }, SAMPLE_AGENCIES.lakeside.rules);
    updateSettings(db, { theme: 'dark' });
    loadSampleData(deps);
    const lakesideId = listAgencies(db).find((a) => a.name === 'Lakeside Interpreting')!.id;
    createJob(deps, { agencyId: lakesideId, type: 'medical', bookedStart: '2026-12-04T09:00', bookedEnd: '2026-12-04T11:00' });
    createJob(deps, { agencyId: mine, type: 'medical', bookedStart: '2026-12-04T09:00', bookedEnd: '2026-12-04T11:00' });

    expect(removeSampleData(db)).toEqual({ pdfPaths: [] });
    const dump = dumpAll(db);
    expect(dump.agencies.map((a) => a.name)).toEqual(['My Agency']);
    expect(dump.rate_profiles).toHaveLength(1);
    expect(dump.jobs.map((j) => j.agencyId)).toEqual([mine]);
    for (const t of ['w2_sources', 'invoices', 'invoice_lines', 'payments', 'expenses', 'ceu_entries'] as const) expect(dump[t]).toHaveLength(0);
    expect(dump.holidays.length).toBeGreaterThan(0);
    const s = getSettings(db);
    expect(s.business).toEqual(DEFAULT_SETTINGS.business);
    expect(s.setAside).toEqual(DEFAULT_SETTINGS.setAside);
    expect(s.ceuCycle).toBeNull();
    expect(s).toMatchObject({ sampleLoaded: false, theme: 'dark', onboarded: true });
    expect(TABLE_NAMES).toHaveLength(11);
    // Can be loaded again.
    expect(loadSampleData(deps)).toBe(true);
  });

  it('never overwrites business info the user already typed', () => {
    updateSettings(db, { business: { ...DEFAULT_SETTINGS.business, yourName: 'Sam Lee' } });
    loadSampleData(deps);
    expect(getSettings(db).business.yourName).toBe('Sam Lee');
    removeSampleData(db);
    expect(getSettings(db).business.yourName).toBe('Sam Lee');
    expect(SAMPLE_BUSINESS.yourName).toBe('Alex Rivera');
  });
});
