/**
 * Realism G + E2 bookkeeping: "Entered in the agency portal" (jobs.portal_entered_on) and "Told the agency the job ran
 * over" (jobs.overrun_told_at). Both are bookkeeping only: they work on a job of a submitted period, and change no
 * total, billing, invoice line or updated_at.
 */
import { createAgency } from '@/db/repos/agencies';
import { getInvoice, listInvoiceLines } from '@/db/repos/invoices';
import { countJobsNotEntered, getJob, setOverrunTold, setPortalEntered } from '@/db/repos/jobs';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb, Job } from '@/db/types';
import { invoiceDetail, portalProgress } from '@/features/invoices/model';
import { todayRest } from '@/features/today/today';
import { overrunInfo, portalRowVisible } from '@/features/jobs/model';
import { SAMPLE_AGENCIES } from '@/sample/sampleData';

import { ServiceError } from '../errors';
import { markReconSubmitted } from '../invoicing';
import { clearJobsPortalEntered, closeJob, createJob, jobLock, markJobsPortalEntered, setJobOverrunTold, setJobPortalEntered, updateJob } from '../jobs';
import type { ServiceDeps } from '../ports';
import { makeFakeEngine } from '../testing/fakeEngine';

let db: AppDb;
let deps: ServiceDeps;

beforeEach(() => {
  db = makeTestDb();
  deps = { db, engine: makeFakeEngine(), today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' };
});

const portalAgency = () => createAgency(db, { name: 'Bridge Access Network', color: 'teal', isPortal: true }, SAMPLE_AGENCIES.bridge.rules);
const invoiceAgency = () => createAgency(db, { name: 'Lakeside Interpreting', color: 'blue', isPortal: false }, SAMPLE_AGENCIES.lakeside.rules);

/** A job on `date` 9:00–10:00, closed with the actual end `end`. */
function closed(agencyId: number, date: string, end = '10:00') {
  const { jobId } = createJob(deps, { agencyId, type: 'educational', bookedStart: `${date}T09:00`, bookedEnd: `${date}T10:00` });
  const res = closeJob(deps, jobId, { outcome: { kind: 'completed', actualStart: `${date}T09:00`, actualEnd: `${date}T${end}` } });
  return { jobId, invoiceId: res.invoiceId! };
}

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ServiceError);
    expect((e as ServiceError).code).toBe(code);
    return;
  }
  throw new Error(`expected ServiceError ${code}`);
}

describe('repo setters', () => {
  it('write only their own column — no billing, total, invoice line or updated_at change', () => {
    const { jobId, invoiceId } = closed(portalAgency(), '2026-11-16');
    const before = getJob(db, jobId)!;
    const linesBefore = listInvoiceLines(db, invoiceId);
    const totalBefore = getInvoice(db, invoiceId)!.totalCents;

    setPortalEntered(db, jobId, '2026-12-02');
    setOverrunTold(db, jobId, '2026-12-02T15:40');
    const after = getJob(db, jobId)!;
    expect(after.portalEnteredOn).toBe('2026-12-02');
    expect(after.overrunToldAt).toBe('2026-12-02T15:40');
    expect({ ...after, portalEnteredOn: null, overrunToldAt: null }).toEqual(before);
    expect(listInvoiceLines(db, invoiceId)).toEqual(linesBefore);
    expect(getInvoice(db, invoiceId)!.totalCents).toBe(totalBefore);

    setPortalEntered(db, jobId, null);
    setOverrunTold(db, jobId, null);
    expect(getJob(db, jobId)).toEqual(before);
  });

  it('counts the jobs of a period not entered yet', () => {
    const a = portalAgency();
    const one = closed(a, '2026-11-16');
    const two = closed(a, '2026-11-17');
    expect(countJobsNotEntered(db, one.invoiceId)).toBe(2);
    setPortalEntered(db, two.jobId, '2026-12-01');
    expect(countJobsNotEntered(db, one.invoiceId)).toBe(1);
  });
});

describe('services are not blocked by the lock of a submitted period', () => {
  it('toggles Entered / Told on a locked job and leaves the billing alone', () => {
    const { jobId, invoiceId } = closed(portalAgency(), '2026-11-16', '10:20');
    markReconSubmitted(deps, invoiceId, { submittedOn: '2026-12-01' });
    expect(jobLock(db, jobId)).not.toBeNull();
    expectCode(() => updateJob(deps, jobId, { note: 'x' }), 'job_locked');

    const before = getJob(db, jobId)!;
    const inv = getInvoice(db, invoiceId)!;
    setJobPortalEntered(deps, jobId, true); // default date = deps.today()
    expect(getJob(db, jobId)!.portalEnteredOn).toBe('2026-12-02');
    setJobPortalEntered(deps, jobId, true, '2026-12-01');
    expect(getJob(db, jobId)!.portalEnteredOn).toBe('2026-12-01');
    setJobOverrunTold(deps, jobId, true, '2026-12-02T09:15');
    expect(getJob(db, jobId)!.overrunToldAt).toBe('2026-12-02T09:15');

    const after = getJob(db, jobId)!;
    expect(after.billing).toEqual(before.billing);
    expect(after.totalCents).toBe(before.totalCents);
    expect(after.updatedAt).toBe(before.updatedAt);
    expect(getInvoice(db, invoiceId)).toEqual(inv);

    setJobPortalEntered(deps, jobId, false);
    setJobOverrunTold(deps, jobId, false);
    expect(getJob(db, jobId)).toMatchObject({ portalEnteredOn: null, overrunToldAt: null });
  });

  it('also works on a job of a sent invoice (Told the agency)', () => {
    const { jobId } = closed(invoiceAgency(), '2026-11-17', '11:00');
    setJobOverrunTold(deps, jobId, true, '2026-11-17T11:30');
    expect(getJob(db, jobId)!.overrunToldAt).toBe('2026-11-17T11:30');
  });

  it('refuses a job that is not closed, a W-2 shift and a missing job', () => {
    const a = portalAgency();
    const { jobId } = createJob(deps, { agencyId: a, type: 'educational', bookedStart: '2026-12-05T09:00', bookedEnd: '2026-12-05T10:00' });
    expectCode(() => setJobPortalEntered(deps, jobId, true), 'not_found');
    expectCode(() => setJobOverrunTold(deps, jobId, true), 'not_found');
    expectCode(() => setJobPortalEntered(deps, 9999, true), 'not_found');
  });
});

describe('Mark all as entered', () => {
  it('stamps only the jobs not entered yet, returns them, and Undo clears exactly those', () => {
    const a = portalAgency();
    const first = closed(a, '2026-11-16');
    const second = closed(a, '2026-11-17');
    const third = closed(a, '2026-11-18');
    setJobPortalEntered(deps, first.jobId, true, '2026-11-30');

    const detail = () => invoiceDetail(db, first.invoiceId, '2026-12-02')!;
    expect(detail().portal).toEqual({ entered: 1, total: 3, pendingJobIds: [second.jobId, third.jobId] });

    const changed = markJobsPortalEntered(deps, detail().portal!.pendingJobIds);
    expect(changed).toEqual([second.jobId, third.jobId]);
    expect(detail().portal).toEqual({ entered: 3, total: 3, pendingJobIds: [] });
    expect(getJob(db, first.jobId)!.portalEnteredOn).toBe('2026-11-30'); // not overwritten
    expect(getJob(db, second.jobId)!.portalEnteredOn).toBe('2026-12-02');

    clearJobsPortalEntered(deps, changed);
    expect(detail().portal).toEqual({ entered: 1, total: 3, pendingJobIds: [second.jobId, third.jobId] });
    expect(markJobsPortalEntered(deps, [])).toEqual([]);
  });
});

describe('S-15 lines and counts', () => {
  it('marks each job\'s service line with its entered date; an invoice has no portal progress', () => {
    const a = portalAgency();
    const one = closed(a, '2026-11-16');
    closed(a, '2026-11-17');
    setJobPortalEntered(deps, one.jobId, true, '2026-12-01');
    const m = invoiceDetail(db, one.invoiceId, '2026-12-02')!;
    const service = m.lines.filter((l) => l.group === 'service');
    expect(service.map((l) => [l.jobId, l.portalEnteredOn])).toEqual([
      [one.jobId, '2026-12-01'],
      [expect.any(Number), null],
    ]);

    const lk = closed(invoiceAgency(), '2026-11-17');
    const inv = invoiceDetail(db, lk.invoiceId, '2026-12-02')!;
    expect(inv.portal).toBeNull();
  });

  it('portalProgress counts entered jobs', () => {
    expect(portalProgress([])).toEqual({ entered: 0, total: 0, pendingJobIds: [] });
    expect(portalProgress([{ id: 1, portalEnteredOn: '2026-12-01' }, { id: 2, portalEnteredOn: null }])).toEqual({ entered: 1, total: 2, pendingJobIds: [2] });
  });
});

describe('Today "Ready to submit" row', () => {
  it('counts the jobs not entered yet (0 once all are)', () => {
    const a = portalAgency();
    const one = closed(a, '2026-11-16');
    closed(a, '2026-11-17');
    const row = () => todayRest(db, '2026-12-02T10:00').invoices.find((i) => i.id === one.invoiceId)!;
    expect(row()).toMatchObject({ status: 'ready_to_submit', notEntered: 2 });
    setJobPortalEntered(deps, one.jobId, true);
    expect(row().notEntered).toBe(1);
    markJobsPortalEntered(deps, [one.jobId, ...invoiceDetail(db, one.invoiceId, '2026-12-02')!.portal!.pendingJobIds]);
    expect(row().notEntered).toBe(0);
  });
});

describe('S-06 card visibility rules', () => {
  const base: Pick<Job, 'w2Id' | 'status' | 'bookedStart' | 'bookedEnd' | 'actualStart' | 'actualEnd' | 'overrunToldAt'> = {
    w2Id: null,
    status: 'completed',
    bookedStart: '2026-12-02T09:00',
    bookedEnd: '2026-12-02T11:00',
    actualStart: '2026-12-02T09:00',
    actualEnd: '2026-12-02T11:35',
    overrunToldAt: null,
  };

  it('overrun: completed agency job, Actual longer than Booked, not told yet → the card with the minutes', () => {
    expect(overrunInfo(base)).toEqual({ minutes: 35, toldAt: null });
  });

  it('overrun: nothing when on time or shorter, W-2, not completed, or no actual times', () => {
    expect(overrunInfo({ ...base, actualEnd: '2026-12-02T11:00' })).toBeNull();
    expect(overrunInfo({ ...base, actualEnd: '2026-12-02T10:30' })).toBeNull();
    expect(overrunInfo({ ...base, w2Id: 3 })).toBeNull();
    expect(overrunInfo({ ...base, status: 'cancelled' })).toBeNull();
    expect(overrunInfo({ ...base, status: 'upcoming', actualStart: null, actualEnd: null })).toBeNull();
  });

  it('overrun: once told it shows the stamp (for Undo), even if the times were corrected later', () => {
    expect(overrunInfo({ ...base, overrunToldAt: '2026-12-02T11:40' })).toEqual({ minutes: 35, toldAt: '2026-12-02T11:40' });
    expect(overrunInfo({ ...base, actualEnd: '2026-12-02T11:00', overrunToldAt: '2026-12-02T11:40' })?.toldAt).toBe('2026-12-02T11:40');
  });

  it('overrun: a job ending after midnight counts across the day boundary', () => {
    const late = { ...base, bookedStart: '2026-12-02T22:00', bookedEnd: '2026-12-02T23:30', actualStart: '2026-12-02T22:00', actualEnd: '2026-12-03T00:15' };
    expect(overrunInfo(late)?.minutes).toBe(45);
  });

  it('portal row: only a closed, billable job of a portal agency', () => {
    const billable = { w2Id: null, status: 'completed' as const, billing: { billable: true } as Job['billing'] };
    expect(portalRowVisible(billable, true)).toBe(true);
    expect(portalRowVisible(billable, false)).toBe(false);
    expect(portalRowVisible({ ...billable, status: 'upcoming' }, true)).toBe(false);
    expect(portalRowVisible({ ...billable, billing: { billable: false } as Job['billing'] }, true)).toBe(false);
    expect(portalRowVisible({ ...billable, billing: null }, true)).toBe(false);
    expect(portalRowVisible({ ...billable, w2Id: 1 }, true)).toBe(false);
  });
});
