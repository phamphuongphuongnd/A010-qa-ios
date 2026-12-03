/**
 * No half-done writes (product requirement "không mất dữ liệu"): every multi-step write is one transaction. A SQLite
 * trigger makes one step in the middle of each chain fail (`RAISE(ABORT)`); afterwards the database must be exactly as
 * before — same rows, same numbers. Runs on the §8 sample with the real engine.
 */
import { sql } from 'drizzle-orm';

import { getRateProfile } from '@/db/repos/agencies';
import { deleteAllData, dumpAll, replaceAllData } from '@/db/repos/data';
import type { AppDb } from '@/db/types';
import { agencyId, invoicesOf, sampleDeps } from '@/features/testing/sampleDb';
import { removeSampleData } from '@/sample/load';

import {
  closeAsShortPaid,
  deletePayment,
  finalizeInvoice,
  markInvoiceSent,
  markReconSubmitted,
  recordPayment,
  reopenInvoice,
} from '../invoicing';
import { closeJob, createJob, deleteJob, reopenJob, updateJob } from '../jobs';
import type { ServiceDeps } from '../ports';
import { saveRateProfile } from '../rates';

let deps: ServiceDeps;
let db: AppDb;

beforeEach(() => {
  deps = sampleDeps();
  db = deps.db;
});

const snapshot = () => JSON.stringify(dumpAll(db));
const one = <T>(q: string) => db.get(sql.raw(q)) as T;

/** Makes `when` fail with "boom" for the rest of the test. */
function failOn(when: string) {
  db.run(sql.raw(`create trigger boom ${when} begin select raise(abort, 'boom'); end`));
}

/** Runs `write`, expects it to throw "boom", and the data to be what it was. */
function expectUntouched(write: () => unknown) {
  const before = snapshot();
  expect(write).toThrow(/boom/);
  db.run(sql.raw('drop trigger boom'));
  expect(snapshot()).toBe(before);
}

const openJob = () => one<{ id: number }>("select id from jobs where status = 'upcoming' and agency_id is not null order by booked_start limit 1").id;
const draftOf = (name: string) => invoicesOf(db, name).find((i) => i.status === 'draft' && i.kind === 'invoice')!;
const sentOf = (name: string) => invoicesOf(db, name).find((i) => i.status === 'sent')!;

describe('job writes', () => {
  it('Complete: outcome + snapshot + billing + invoice lines, all or nothing', () => {
    const id = openJob();
    failOn('before insert on invoice_lines');
    expectUntouched(() => closeJob(deps, id, { outcome: { kind: 'completed', actualStart: '2026-12-02T08:00', actualEnd: '2026-12-02T10:00' } }));
  });

  it('"Already done": the new job, its expenses and its Draft', () => {
    failOn('before update on invoices');
    expectUntouched(() =>
      createJob(deps, {
        agencyId: agencyId(db, 'Lakeside'),
        type: 'medical',
        bookedStart: '2026-12-01T09:00',
        bookedEnd: '2026-12-01T11:00',
        expenses: [{ kind: 'parking', amountCents: 800, reimbursable: true }],
        outcome: { kind: 'completed', actualStart: '2026-12-01T09:00', actualEnd: '2026-12-01T11:00' },
      }),
    );
  });

  it('edit / Undo / delete of a closed job on a Draft rebuild that Draft in the same transaction', () => {
    const closed = one<{ id: number }>(
      "select j.id from jobs j join invoices i on i.id = j.invoice_id where i.status = 'draft' and j.agency_id is not null order by j.id limit 1",
    ).id;
    failOn('before insert on invoice_lines');
    expectUntouched(() => updateJob(deps, closed, { milesTenths: 999 }));
    failOn('before delete on invoice_lines');
    expectUntouched(() => reopenJob(deps, closed));
    failOn('before delete on invoice_lines');
    expectUntouched(() => deleteJob(deps, closed));
  });
});

describe('invoice writes', () => {
  it('Finalize: number + next number + lines', () => {
    const inv = draftOf('Lakeside');
    const next = getRateProfile(db, inv.agencyId).billing.nextNumber;
    failOn("before update of status on invoices when new.status = 'finalized'");
    expectUntouched(() => finalizeInvoice(deps, inv.id));
    expect(getRateProfile(db, inv.agencyId).billing.nextNumber).toBe(next);
  });

  it('Mark as sent of a Draft: its Finalize is undone with it', () => {
    const inv = draftOf('Lakeside');
    failOn("before update of status on invoices when new.status = 'sent'");
    expectUntouched(() => markInvoiceSent(deps, inv.id, '2026-12-02'));
  });

  it('Mark as submitted (portal)', () => {
    // A job in the current period opens Bridge's period first.
    createJob(deps, {
      agencyId: agencyId(db, 'Bridge'),
      type: 'educational',
      bookedStart: '2026-12-01T09:00',
      bookedEnd: '2026-12-01T11:00',
      outcome: { kind: 'completed', actualStart: '2026-12-01T09:00', actualEnd: '2026-12-01T11:00' },
    });
    const recon = invoicesOf(db, 'Bridge').find((i) => i.status === 'draft')!;
    failOn("before update of status on invoices when new.status = 'submitted'");
    expectUntouched(() => markReconSubmitted(deps, recon.id, { submittedOn: '2026-12-02' }));
  });

  it('Reopen: status + revision + rebuilt lines', () => {
    const inv = sentOf('Lakeside');
    failOn('before insert on invoice_lines');
    expectUntouched(() => reopenInvoice(deps, inv.id));
  });

  it('payments: delete on a closed-short invoice keeps its short amount in step', () => {
    const inv = sentOf('Lakeside');
    recordPayment(deps, inv.id, { amountCents: 1000, method: 'check' });
    closeAsShortPaid(deps, inv.id);
    const pay = one<{ id: number }>(`select id from payments where invoice_id = ${inv.id} order by id desc limit 1`).id;
    failOn('before update of closed_short_cents on invoices');
    expectUntouched(() => deletePayment(deps, pay));
  });
});

describe('profile, sample, restore, delete all', () => {
  it('Recalculate: a failure on the last job leaves every job and Draft as it was', () => {
    const agency = agencyId(db, 'Lakeside');
    const rules = getRateProfile(db, agency);
    const last = one<{ id: number }>(
      `select max(j.id) id from jobs j join invoices i on i.id = j.invoice_id where i.agency_id = ${agency} and i.status = 'draft'`,
    ).id;
    failOn(`before update of billing on jobs when new.id = ${last}`);
    expectUntouched(() => saveRateProfile(deps, agency, { ...rules, baseRateCents: rules.baseRateCents + 500 }, { recalculate: true }));
  });

  it('Restore: a bad row in the file leaves the old data', () => {
    const dump = dumpAll(db);
    const before = snapshot();
    const bad = { ...dump, payments: [...dump.payments, { ...dump.payments[0]!, id: 9999, invoiceId: 424242 }] };
    expect(() => replaceAllData(db, bad)).toThrow();
    expect(snapshot()).toBe(before);
  });

  it('Delete all data / Remove sample data', () => {
    const files = { deleteDir: jest.fn(), deleteFile: jest.fn() };
    failOn('before delete on agencies');
    expectUntouched(() => deleteAllData(db, files));
    expect(files.deleteDir).not.toHaveBeenCalled(); // PDFs only go once the rows are gone
    failOn('before delete on w2_sources');
    expectUntouched(() => removeSampleData(db));
  });
});
