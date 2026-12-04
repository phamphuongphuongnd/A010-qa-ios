import { createAgency } from '@/db/repos/agencies';
import { getJob, listExpenses, listJobs } from '@/db/repos/jobs';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { SAMPLE_AGENCIES } from '@/sample/sampleData';

import { createJobSeries, MAX_SERIES_JOBS } from '../jobSeries';
import { createJob, type JobFields } from '../jobs';
import type { ServiceDeps } from '../ports';
import { makeFakeEngine } from '../testing/fakeEngine';

let db: AppDb;
let deps: ServiceDeps;
let agencyId: number;

beforeEach(() => {
  db = makeTestDb();
  deps = { db, engine: makeFakeEngine(), today: () => '2026-12-04', nowIso: () => '2026-12-04T15:00:00Z' };
  agencyId = createAgency(db, { name: 'Lakeside Interpreting', color: 'blue', isPortal: false }, SAMPLE_AGENCIES.lakeside.rules);
});

const fields = (over: Partial<JobFields> = {}): JobFields => ({
  agencyId,
  type: 'educational',
  bookedStart: '2026-12-07T09:00',
  bookedEnd: '2026-12-07T10:30',
  offeredAt: '2026-12-04T15:00',
  location: 'Room 12',
  note: 'Fall class',
  team: true,
  jobNo: 'LKS-1',
  ...over,
});

describe('createJobSeries', () => {
  it('creates one independent Upcoming job per date, copying the form', () => {
    const ids = createJobSeries(deps, fields(), ['2026-12-07', '2026-12-14', '2027-01-04']);
    expect(ids).toHaveLength(3);
    const jobs = ids.map((id) => getJob(db, id)!);
    expect(jobs.map((j) => j.bookedStart)).toEqual(['2026-12-07T09:00', '2026-12-14T09:00', '2027-01-04T09:00']);
    expect(jobs.map((j) => j.bookedEnd)).toEqual(['2026-12-07T10:30', '2026-12-14T10:30', '2027-01-04T10:30']);
    for (const j of jobs) {
      expect(j).toMatchObject({
        agencyId,
        w2Id: null,
        status: 'upcoming',
        type: 'educational',
        team: true,
        location: 'Room 12',
        note: 'Fall class',
        offeredAt: '2026-12-04T15:00',
        jobNo: null, // each assignment has its own agency number
        invoiceId: null,
      });
    }
    expect(new Set(jobs.map((j) => j.id)).size).toBe(3);
  });

  it('moves the first date of the form too, and sorts the dates', () => {
    const ids = createJobSeries(deps, fields(), ['2026-12-21', '2026-12-09']);
    expect(ids.map((id) => getJob(db, id)!.bookedStart)).toEqual(['2026-12-09T09:00', '2026-12-21T09:00']);
  });

  it('an end earlier than the start stays on the same date ("next day" rule)', () => {
    const ids = createJobSeries(deps, fields({ bookedStart: '2026-12-07T22:00', bookedEnd: '2026-12-07T02:00' }), ['2026-12-10', '2026-12-17']);
    expect(ids.map((id) => [getJob(db, id)!.bookedStart, getJob(db, id)!.bookedEnd])).toEqual([
      ['2026-12-10T22:00', '2026-12-10T02:00'],
      ['2026-12-17T22:00', '2026-12-17T02:00'],
    ]);
  });

  it('is the same as createJob for each date (no expenses, no outcome)', () => {
    const [id] = createJobSeries(deps, fields(), ['2026-12-07']);
    const single = createJob(deps, { ...fields(), jobNo: null }).jobId;
    const { id: _a, createdAt: _c1, ...a } = getJob(db, id)! as Record<string, unknown>;
    const { id: _b, createdAt: _c2, ...b } = getJob(db, single)! as Record<string, unknown>;
    expect(a).toEqual(b);
    expect(listExpenses(db, id)).toEqual([]);
  });

  it('all or nothing: a failure on a later date leaves no job behind', () => {
    expect(() => createJobSeries(deps, fields(), ['2026-12-07', '2026-02-30'])).toThrow();
    expect(listJobs(db)).toHaveLength(0);
  });

  it('refuses an empty list and more than the cap', () => {
    expect(() => createJobSeries(deps, fields(), [])).toThrow(expect.objectContaining({ code: 'series_empty' }));
    const many = Array.from({ length: MAX_SERIES_JOBS + 1 }, (_, i) => `2027-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`);
    expect(() => createJobSeries(deps, fields(), many)).toThrow(expect.objectContaining({ code: 'series_too_long' }));
    expect(listJobs(db)).toHaveLength(0);
  });
});
