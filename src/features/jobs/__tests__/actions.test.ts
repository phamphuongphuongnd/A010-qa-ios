/**
 * Close / create-done / delete with the 5-second Undo (product.md §5.0, S-04 snackbar "Added to Lakeside invoice
 * (Nov 16–29)" [Undo] [View], S-05 "Saved — not billable (…)"). Real engine, in-memory database.
 */
import { createAgency } from '@/db/repos/agencies';
import { listInvoices } from '@/db/repos/invoices';
import { getJob, getJobWithExpenses, listJobs } from '@/db/repos/jobs';
import { createW2Source } from '@/db/repos/w2';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { SAMPLE_AGENCIES } from '@/sample/sampleData';
import { engine } from '@/services/engine';
import { closeJob, createJob } from '@/services/jobs';
import type { ServiceDeps } from '@/services/ports';
import { showSnackbar, type SnackbarOptions } from '@/ui';

import { closeWithUndo, createDoneWithUndo, deleteWithUndo, errorText } from '../actions';
import { ServiceError } from '@/services/errors';

jest.mock('@/services/router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/ui', () => ({
  showSnackbar: jest.fn(),
  haptics: { success: jest.fn(), error: jest.fn(), tick: jest.fn() },
}));

const snack = showSnackbar as jest.Mock;
const lastSnack = (): SnackbarOptions => snack.mock.calls[snack.mock.calls.length - 1]![0];
const press = (label: string) => lastSnack().actions!.find((a) => a.label === label)!.onPress();

let db: AppDb;
let deps: ServiceDeps;
let lakeside: number;

beforeEach(() => {
  snack.mockClear();
  db = makeTestDb();
  deps = { db, engine, today: () => '2026-12-02', nowIso: () => '2026-12-02T15:00:00Z' };
  lakeside = createAgency(db, { name: 'Lakeside Interpreting', color: 'blue' }, SAMPLE_AGENCIES.lakeside.rules);
});

const upcoming = (start: string, end: string, extra = {}) =>
  createJob(deps, { agencyId: lakeside, type: 'medical', bookedStart: start, bookedEnd: end, location: 'Clinic', ...extra }).jobId;

describe('closeWithUndo', () => {
  it('S-04 Complete → "Added to Lakeside invoice (Nov 16–29)"; Undo puts it back as Upcoming and drops the empty draft', () => {
    const id = upcoming('2026-11-17T09:00', '2026-11-17T10:00');
    const res = closeWithUndo(deps, id, {
      outcome: { kind: 'completed', actualStart: '2026-11-17T09:00', actualEnd: '2026-11-17T10:10' },
      milesTenths: 120,
    });
    expect(res.totalCents).toBe(12000);
    expect(lastSnack().message).toBe('Added to Lakeside invoice (Nov 16–29)');
    expect(lastSnack().actions!.map((a) => a.label)).toEqual(['Undo', 'View']);
    expect(listInvoices(db)).toHaveLength(1);

    press('Undo');
    const back = getJob(db, id)!;
    expect(back).toMatchObject({ status: 'upcoming', invoiceId: null, milesTenths: 0, totalCents: 0 });
    expect(listInvoices(db)).toHaveLength(0);
  });

  it('S-05 0% tier → "Saved — not billable (48 h or more notice)", only Undo', () => {
    const id = upcoming('2026-11-27T10:00', '2026-11-27T12:00');
    closeWithUndo(deps, id, { outcome: { kind: 'cancelled', noticeAt: '2026-11-25T10:00' } }, { notBillable: 'Not billable (48 h or more notice)' });
    expect(lastSnack().message).toBe('Saved — not billable (48 h or more notice)');
    expect(lastSnack().actions!.map((a) => a.label)).toEqual(['Undo']);
  });

  it('Change outcome: Undo restores the previous outcome, travel and expenses', () => {
    const id = upcoming('2026-11-18T13:00', '2026-11-18T16:00');
    closeJob(deps, id, {
      outcome: { kind: 'completed', actualStart: '2026-11-18T13:00', actualEnd: '2026-11-18T16:20' },
      milesTenths: 340,
      expenses: [{ kind: 'parking', amountCents: 1200, reimbursable: true }],
    });
    const before = getJob(db, id)!;
    closeWithUndo(deps, id, { outcome: { kind: 'no_show' }, milesTenths: 0 });
    expect(getJob(db, id)!.status).toBe('no_show');
    press('Undo');
    const after = getJobWithExpenses(db, id)!;
    expect(after).toMatchObject({ status: 'completed', actualEnd: '2026-11-18T16:20', milesTenths: 340, totalCents: before.totalCents });
    expect(after.expenses.map((e) => e.amountCents)).toEqual([1200]);
  });

  it('W-2 shift → "Shift logged — $128.00 estimated"', () => {
    const w = createW2Source(db, { name: 'SignLink VRS', color: 'gray', wageCents: 3200 });
    const id = createJob(deps, { w2Id: w, type: 'vri', bookedStart: '2026-11-29T08:00', bookedEnd: '2026-11-29T12:00' }).jobId;
    closeWithUndo(deps, id, { outcome: { kind: 'completed', actualStart: '2026-11-29T08:00', actualEnd: '2026-11-29T12:00' } });
    expect(lastSnack().message).toBe('Shift logged — $128.00 estimated');
  });

  it('refusals carry their own copy', () => {
    expect(() => closeWithUndo(deps, 999, { outcome: { kind: 'no_show' } })).toThrow(ServiceError);
    expect(errorText(new ServiceError('job_locked'))).toBe('This job is on a sent invoice. Reopen the invoice to edit it.');
    expect(errorText(new ServiceError('not_found'))).toBe('This job no longer exists.');
    expect(errorText(new Error('x'))).toBe('Something went wrong. Try again.');
  });
});

describe('createDoneWithUndo / deleteWithUndo', () => {
  it('"Already done" Save completes at once; Undo deletes the job', () => {
    const { jobId } = createDoneWithUndo(
      deps,
      { agencyId: lakeside, type: 'medical', bookedStart: '2026-11-30T14:00', bookedEnd: '2026-11-30T15:00', milesTenths: 160 },
      { expenses: [{ kind: 'parking', amountCents: 800, reimbursable: true }], outcome: { kind: 'completed', actualStart: '2026-11-30T14:00', actualEnd: '2026-11-30T15:25' } },
    );
    // Mockup S-03 Already done: 1 h 25 min → 2.0 h × $60 + parking $8.00 = $128.00.
    expect(getJob(db, jobId)!.totalCents).toBe(12800);
    expect(lastSnack().message).toBe('Added to Lakeside invoice (Nov 30–Dec 13)');
    press('Undo');
    expect(getJob(db, jobId)).toBeNull();
  });

  it('Delete job → Undo re-creates it with its outcome and expenses', () => {
    const id = upcoming('2026-11-18T13:00', '2026-11-18T16:00', { jobNo: 'LKS-1' });
    closeJob(deps, id, {
      outcome: { kind: 'completed', actualStart: '2026-11-18T13:00', actualEnd: '2026-11-18T16:20' },
      expenses: [{ kind: 'tolls', amountCents: 500, reimbursable: true }],
    });
    const total = getJob(db, id)!.totalCents;
    deleteWithUndo(deps, id);
    expect(listJobs(db)).toHaveLength(0);
    expect(lastSnack().message).toBe('Job deleted');
    press('Undo');
    const [again] = listJobs(db);
    const full = getJobWithExpenses(db, again!.id)!;
    expect(full).toMatchObject({ jobNo: 'LKS-1', status: 'completed', totalCents: total, location: 'Clinic' });
    expect(full.expenses.map((e) => e.kind)).toEqual(['tolls']);
  });
});
