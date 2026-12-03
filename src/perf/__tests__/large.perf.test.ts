/**
 * qa/perf: every screen query and heavy write on the large dataset (src/sample/large.ts: 3 years, ~3,000 jobs, ~280
 * invoices), timed on better-sqlite3 with budgets. A budget fails the test; the table goes to qa/perf with
 * `PERF_OUT=qa/perf/<file>.md npx jest src/perf`. Dev machine ≈ 6–10× faster than the Galaxy A13 release build.
 */
import { writeFileSync } from 'fs';

import { sql } from 'drizzle-orm';

import { addDays, type LocalDate } from '@/domain';

import { getRateProfile, listAgencies } from '@/db/repos/agencies';
import { listCeuEntries } from '@/db/repos/ceu';
import { dumpAll, replaceAllData } from '@/db/repos/data';
import { enabledHolidaySet, ensureFederalHolidays, usFederalHolidays } from '@/db/repos/holidays';
import { holidays } from '@/db/schema';
import { getInvoiceWithPaid, listInvoices } from '@/db/repos/invoices';
import { getJobWithExpenses, hasAnyJob, listJobItems, listRecentJobItems } from '@/db/repos/jobs';
import { listW2Sources } from '@/db/repos/w2';
import { makeTestDb } from '@/db/testing/testDb';
import type { AppDb } from '@/db/types';
import { ceuProgress } from '@/features/ceu/ceu';
import { invoiceDoc } from '@/features/invoices/document';
import { displayStatus, invoiceDetail, invoiceList } from '@/features/invoices/model';
import { filterJobs, groupByDay, type JobsFilter } from '@/features/jobs/jobsList';
import { makeAmountReader, needsClosing, payerOf } from '@/features/jobs/model';
import { buildCsv } from '@/features/reports/csvData';
import { buildReport, reportPeriod } from '@/features/reports/model';
import { setAsideModel } from '@/features/setaside/model';
import { todayModel, todayRest, todayTop } from '@/features/today/today';
import { invoiceHtml } from '@/pdf/invoiceHtml';
import { LARGE_NOW, LARGE_TODAY, loadLargeDataset } from '@/sample/large';
import { installCodec, makeCodec, resetCodec } from '@/backup/codec';
import { open, seal } from '@/backup/format';
import { pack, unpack } from '@/backup/pack';
import { backupDump, backupDumpJson, buildBackup, openBackup, restoreBackup, setBackupPassword, storedBackupKey } from '@/backup/service';
import { makeFakeIO, testRng } from '@/backup/testing/fakes';
import { nodeNativeCodec } from '@/backup/testing/nodeCodec';
import { engine } from '@/services/engine';
import { finalizeInvoice, markInvoiceSent, recordPayment, reopenInvoice } from '@/services/invoicing';
import { closeJob, createJob, jobLock } from '@/services/jobs';
import type { ServiceDeps } from '@/services/ports';
import { saveRateProfile } from '@/services/rates';

import { median, record, results, rolledBack, table } from '../bench';

jest.setTimeout(600_000);

/** Screen read (the whole model a screen builds on open / after a write). */
const SCREEN = 50;
/** One user write (close a job, finalize, record payment…). */
const WRITE = 80;
/** A one-off export (CSV, the HTML of a 100-line PDF) or the rare 100-line invoice: the user waits for a file / share sheet. */
const EXPORT = 150;

let db: AppDb;
const deps = (d: AppDb): ServiceDeps => ({ db: d, engine, today: () => LARGE_TODAY, nowIso: () => '2026-12-02T15:00:00Z' });
const one = <T>(q: string) => db.get(sql.raw(q)) as T;

beforeAll(() => {
  db = makeTestDb();
  const t0 = performance.now();
  const s = loadLargeDataset(deps(db));
  record(`Dựng bộ dữ liệu lớn (${s.jobs} Job, ${s.invoices} hoá đơn qua service thật)`, performance.now() - t0, Infinity, 1, 'tham khảo: ~3.000 lần ghi / đóng Job');
});

afterAll(() => {
  const out = process.env.PERF_OUT;
  if (out) writeFileSync(out, `${table(results)}\n`);
});

function check(name: string, fn: () => unknown, budget: number, runs = 5, note?: string) {
  record(name, median(fn, runs), budget, runs, note);
}

// Every timing of a test is checked after it ran (all of them are measured even when one is over budget).
let mark = 0;
beforeEach(() => {
  mark = results.length;
});
afterEach(() => {
  const over = results.slice(mark).filter((r) => r.ms > r.budget);
  expect(over.map((r) => `${r.name}: ${r.ms} ms > ${r.budget} ms`)).toEqual([]);
});

/** What S-07 computes on open: all jobs, payers, locked invoices, filter + day groups, needs-closing count, amounts of the first rows. */
function jobsScreen(f: JobsFilter) {
  const jobs = listJobItems(db, f.segment === 'upcoming' ? { statuses: ['upcoming'] } : {});
  hasAnyJob(db);
  const agencies = listAgencies(db, { includeArchived: true });
  const w2s = listW2Sources(db, { includeArchived: true });
  const locked = new Set(listInvoices(db).filter((i) => i.status !== 'draft').map((i) => i.id));
  const amountOf = makeAmountReader(db);
  const groups = groupByDay(filterJobs(jobs, f, LARGE_NOW));
  const count = jobs.filter((j) => needsClosing(j, LARGE_NOW)).length;
  const rows = groups.slice(0, 10).flatMap((g) => g.jobs.map((j) => [amountOf(j), j.invoiceId !== null && locked.has(j.invoiceId)]));
  return { agencies, w2s, rows, count };
}

const F: JobsFilter = { segment: 'past', payers: [], statuses: [], query: '' };

describe('screen reads', () => {
  it('Today (S-02)', () => {
    check('Today: todayModel + số tiền thẻ', () => {
      const m = todayModel(db, LARGE_NOW, new Date('2026-12-02T15:00:00Z'));
      const amount = makeAmountReader(db);
      for (const j of [...m.needsClosing, ...m.today, ...m.next]) {
        amount(j);
        payerOf(db, j);
      }
    }, SCREEN);
    // perf3: the first frame reads only the top (reminders, Needs closing, Today, Next 7) and its 3 cards' amounts.
    check('Today khung đầu: todayTop + 3 thẻ (perf3)', () => {
      const m = todayTop(db, LARGE_NOW, new Date('2026-12-02T15:00:00Z'));
      const amount = makeAmountReader(db);
      for (const j of [...m.needsClosing, ...m.today].slice(0, 3)) {
        amount(j);
        payerOf(db, j);
      }
    }, SCREEN);
    check('Today phần sau: todayRest (hoá đơn + Set aside)', () => todayRest(db, LARGE_NOW), SCREEN);
  });

  it('app start: federal holidays already there (perf2: one read instead of 33 INSERTs)', () => {
    const years = [2025, 2026, 2027];
    check('Khởi động: ngày lễ — cách cũ (33 INSERT … on conflict do nothing)', () => {
      for (const y of years) for (const h of usFederalHolidays(y)) db.insert(holidays).values({ date: h.date, name: h.name, enabled: true }).onConflictDoNothing().run();
    }, Infinity, 5, 'tham khảo "trước"; sau đó Today dựng lại toàn bộ (markTablesChanged)');
    check('Khởi động: ngày lễ — ensureFederalHolidays (không thiếu → 0 lệnh ghi)', () => expect(ensureFederalHolidays(db, years)).toBe(0), 5);
  });

  it('Jobs list (S-07): segments, agency + status filter, search', () => {
    check('Jobs: mở tab (Past, mọi Job)', () => jobsScreen(F), SCREEN);
    check('Jobs: Upcoming', () => jobsScreen({ ...F, segment: 'upcoming' }), SCREEN);
    // perf2: Past pages 250 → 1,000 → all; each step's read + filter + group (the jump that froze the A13 was 250 → all).
    for (const n of [250, 1000]) {
      check(`Jobs › Past: trang ${n} Job mới nhất (đọc + lọc + nhóm)`, () => groupByDay(filterJobs(listRecentJobItems(db, n), F, LARGE_NOW)), SCREEN);
    }
    check('Jobs › Past: mọi Job (đọc + lọc + nhóm)', () => groupByDay(filterJobs(listJobItems(db), F, LARGE_NOW)), SCREEN);
    check('Jobs: All + lọc 2 agency + Completed', () => jobsScreen({ segment: 'all', payers: ['a1', 'a2'], statuses: ['completed'], query: '' }), SCREEN);
    const jobs = listJobItems(db);
    check('Jobs: gõ tìm "LKS-1" (lọc lại trong bộ nhớ)', () => filterJobs(jobs, { ...F, segment: 'all', query: 'LKS-1' }, LARGE_NOW), 15);
  });

  it('Job detail (S-06)', () => {
    const id = one<{ id: number }>("select id from jobs where status = 'completed' and invoice_id is not null order by id desc limit 1").id;
    check('Job detail: Job + chi phí + khoá + hoá đơn', () => {
      const j = getJobWithExpenses(db, id)!;
      jobLock(db, id);
      getInvoiceWithPaid(db, j.invoiceId!);
      enabledHolidaySet(db);
      payerOf(db, j);
      getRateProfile(db, j.agencyId!);
    }, 25);
  });

  it('Invoices list (S-11) and detail (S-12)', () => {
    check('Invoices: tab All', () => invoiceList(db, 'all', LARGE_TODAY), SCREEN);
    check('Invoices: tab Open', () => invoiceList(db, 'open', LARGE_TODAY), SCREEN);
    const typical = one<{ id: number; n: number }>(
      'select invoice_id id, count(*) n from invoice_lines group by invoice_id order by n limit 1 offset (select count(distinct invoice_id) / 2 from invoice_lines)',
    );
    check(`Invoice detail: hoá đơn cỡ giữa (${typical.n} dòng)`, () => invoiceDetail(db, typical.id, LARGE_TODAY), SCREEN);
    const big = one<{ id: number; n: number }>('select invoice_id id, count(*) n from invoice_lines group by invoice_id order by n desc limit 1');
    check(`Invoice detail: hoá đơn lớn nhất (${big.n} dòng)`, () => invoiceDetail(db, big.id, LARGE_TODAY), EXPORT, 5, 'tháng cao điểm Metro');
  });

  it('Reports (S-16), Set-aside (S-17), CEU (S-18)', () => {
    check('Reports: năm nay, theo Job', () => buildReport(db, reportPeriod('this_year', LARGE_TODAY), 'job'), SCREEN);
    check('Reports: năm nay, theo tiền nhận', () => buildReport(db, reportPeriod('this_year', LARGE_TODAY), 'payment'), SCREEN);
    check('Reports: tháng trước', () => buildReport(db, reportPeriod('last_month', LARGE_TODAY), 'job'), SCREEN);
    check('Set-aside: năm nay', () => setAsideModel(db, 'this_year', LARGE_TODAY), 25);
    check('CEU log + tiến độ', () => ceuProgress(listCeuEntries(db), { start: '2024-01-01', end: '2027-12-31', requiredTenths: 80, psRequiredTenths: 60 }), 25);
  });
});

describe('writes (each rolled back and timed again)', () => {
  it('close a job → its invoice (S-04 / S-05)', () => {
    const open = one<{ id: number }>(`select id from jobs where status = 'upcoming' and agency_id is not null and booked_start < '${LARGE_NOW}' order by booked_start limit 1`);
    check('Đóng Job (Complete) → snapshot → dòng hoá đơn', () =>
      rolledBack(db, (tx) => {
        const j = getJobWithExpenses(tx, open.id)!;
        closeJob(deps(tx), open.id, { outcome: { kind: 'completed', actualStart: j.bookedStart, actualEnd: j.bookedEnd } });
      }), WRITE);
    const agency = one<{ id: number }>("select id from agencies where name like 'Metro%'").id;
    check('Ghi Job "Already done" vào hoá đơn tháng (Metro)', () =>
      rolledBack(db, (tx) =>
        createJob(deps(tx), {
          agencyId: agency,
          type: 'legal',
          bookedStart: '2026-12-01T09:00',
          bookedEnd: '2026-12-01T11:00',
          outcome: { kind: 'completed', actualStart: '2026-12-01T09:00', actualEnd: '2026-12-01T11:30' },
        }),
      ), WRITE);
  });

  it('Finalize / Mark as sent / Reopen / payment (S-12, S-13, S-14)', () => {
    const draft = one<{ id: number }>("select i.id from invoices i where i.kind = 'invoice' and i.status = 'draft' order by (select count(*) from jobs j where j.invoice_id = i.id) desc limit 1").id;
    check('Finalize hoá đơn nháp', () => rolledBack(db, (tx) => finalizeInvoice(deps(tx), draft)), WRITE);
    check('Mark as sent (nháp → finalize → sent)', () => rolledBack(db, (tx) => markInvoiceSent(deps(tx), draft, LARGE_TODAY)), WRITE);
    const sent = one<{ id: number }>("select id from invoices where status = 'sent' order by total_cents desc limit 1").id;
    check('Reopen hoá đơn đã gửi (-R1)', () => rolledBack(db, (tx) => reopenInvoice(deps(tx), sent)), WRITE);
    check('Record payment', () => rolledBack(db, (tx) => recordPayment(deps(tx), sent, { amountCents: 1000, method: 'check' })), WRITE);
  });

  it('Recalculate a profile (S-09 Save → Recalculate)', () => {
    const a = one<{ id: number; n: number }>(
      "select i.agency_id id, count(*) n from jobs j join invoices i on i.id = j.invoice_id where i.status = 'draft' group by i.agency_id order by n desc limit 1",
    );
    const rules = getRateProfile(db, a.id);
    check(`Recalculate (${a.n} Job trên nháp)`, () => rolledBack(db, (tx) => saveRateProfile(deps(tx), a.id, { ...rules, baseRateCents: rules.baseRateCents + 100 }, { recalculate: true })), 200, 3);
  });
});

describe('exports', () => {
  it('CSV, the whole year (S-16 Export)', () => {
    for (const kind of ['jobs', 'payments', 'expenses', 'ceus'] as const) check(`CSV ${kind} 2026`, () => buildCsv(db, kind, 2026, LARGE_TODAY), EXPORT, 3);
  });

  it('invoice HTML for the PDF (60 lines)', () => {
    const id = one<{ id: number; n: number }>('select invoice_id id, count(*) n from invoice_lines group by invoice_id having n >= 60 order by n limit 1');
    expect(id).toBeDefined();
    check(`HTML PDF hoá đơn (${id.n} dòng)`, () => invoiceHtml(invoiceDoc(db, id.id, LARGE_TODAY)!), EXPORT, 3);
  });

  it('backup → restore round trip (S-22), identical data; old JS path vs perf2 (SQL JSON + codec)', async () => {
    const { io } = makeFakeIO();
    await setBackupPassword(db, 'perf password', testRng, 1000);
    const key = storedBackupKey(db)!;

    // Before perf2: JS dump + JSON.stringify + fflate zip + @noble GCM; open = GCM + unzip + JSON.parse; JS row inserts.
    let t0 = performance.now();
    const oldFile = seal(pack({ dump: backupDump(db), files: {}, createdAt: 'x' }), key, testRng);
    record('Sao lưu — đường JS cũ (dumpAll + stringify + fflate + GCM JS)', performance.now() - t0, Infinity, 1, 'tham khảo "trước"');
    const oldTarget = makeTestDb();
    t0 = performance.now();
    const old = unpack(open(oldFile, key));
    replaceAllData(oldTarget, old.dump);
    record('Khôi phục — đường JS cũ (giải mã + JSON.parse + chèn từng dòng)', performance.now() - t0, Infinity, 1, 'tham khảo "trước"');

    t0 = performance.now();
    const made = await buildBackup({ db, io, rng: testRng });
    record(`Sao lưu (dump SQL JSON + zip + mã hoá, ${Math.round(made.bytes.length / 1000)} KB)`, performance.now() - t0, 1500, 1, 'jest = codec JS; trên máy: native ngoài luồng JS');
    const target = makeTestDb();
    t0 = performance.now();
    const opened = await openBackup(target, made.bytes, 'perf password');
    await restoreBackup({ db: target, io: makeFakeIO().io, rng: testRng }, opened);
    record('Khôi phục (giải mã + SQLite json_each, 1 transaction)', performance.now() - t0, 3000, 1, 'trên máy: SQL async ngoài luồng JS');
    const a = dumpAll(db);
    for (const b of [dumpAll(target), dumpAll(oldTarget)]) {
      for (const k of Object.keys(a) as (keyof typeof a)[]) {
        if (k === 'settings') continue;
        expect(JSON.stringify(b[k])).toBe(JSON.stringify(a[k]));
      }
    }
    // With a native-speed codec (Node zlib / crypto stand in for the phone's module): what is left is SQLite + glue.
    installCodec(makeCodec(nodeNativeCodec));
    try {
      t0 = performance.now();
      const nat = await buildBackup({ db, io, rng: testRng });
      record('Sao lưu, codec native (giả lập Node zlib/crypto)', performance.now() - t0, 500, 1, 'phần còn lại: SQL dump + ghép zip');
      const target2 = makeTestDb();
      t0 = performance.now();
      await restoreBackup({ db: target2, io: makeFakeIO().io, rng: testRng }, await openBackup(target2, nat.bytes, 'perf password'));
      record('Khôi phục, codec native (giả lập)', performance.now() - t0, 1000, 1, 'SQL json_each + kiểm; trên máy chạy ngoài luồng JS');
      expect(dumpAll(target2).jobs.length).toBe(a.jobs.length);
      // perf3: Replace over a phone that already has the 3 years (the A13 case: every row deleted first).
      t0 = performance.now();
      await restoreBackup({ db: target2, io: makeFakeIO().io, rng: testRng }, await openBackup(target2, nat.bytes, 'perf password'));
      record('Replace trên DB đã có 3 năm, codec native (giả lập)', performance.now() - t0, 1000, 1, 'perf3: khoá ngoại tắt lúc thay (xoá = cắt bảng), bỏ lượt kiểm từng cột');
      expect(dumpAll(target2).jobs.length).toBe(a.jobs.length);
    } finally {
      resetCodec();
    }
    // The SQL-built data.json is the JS one, byte for byte, on 3 years of data.
    expect((await backupDumpJson(db)).json).toBe(JSON.stringify(backupDump(db)));
  });
});

describe('the large dataset (src/sample/large.ts)', () => {
  const n = (q: string) => one<{ n: number }>(q).n;
  const values = (q: string) => (db.all(sql.raw(q)) as { v: string }[]).map((r) => r.v).sort();

  it('has the shape qa/perf talks about', () => {
    expect(n('select count(*) n from jobs')).toBeGreaterThan(2900);
    expect(n('select count(*) n from invoices')).toBeGreaterThan(240);
    expect(n('select count(*) n from agencies')).toBe(8);
    expect(n('select count(*) n from agencies where is_portal = 1')).toBe(2);
    expect(n('select count(*) n from agencies where archived_at is not null')).toBe(1);
    expect(n('select count(*) n from w2_sources')).toBe(2);
    expect(n('select count(*) n from ceu_entries')).toBe(60);
    expect(n('select count(*) n from expenses')).toBeGreaterThan(300);
    expect(n('select count(*) n from invoices where revision > 0')).toBeGreaterThan(0);
    expect(values('select distinct status v from jobs')).toEqual(['cancelled', 'completed', 'no_show', 'upcoming']);
    expect(values('select distinct status v from invoices')).toEqual(['closed_short', 'draft', 'finalized', 'sent', 'submitted']);
    const cycles = values("select distinct json_extract(rules, '$.billing.cycle.kind') v from rate_profiles");
    expect(cycles).toEqual(['biweekly', 'monthly', 'per_job', 'semi_monthly', 'weekly']);
    const statuses = new Set(listInvoices(db).map((i) => displayStatus(i, LARGE_TODAY)));
    for (const s of ['overdue', 'partially_paid', 'paid', 'ready_to_send', 'closed_short'] as const) expect(statuses).toContain(s);
    expect(addDays(LARGE_TODAY as LocalDate, 0)).toBe('2026-12-02');
  });

  it('is consistent: every invoice total is the sum of its lines, every billable closed job is on an invoice', () => {
    expect(n('select count(*) n from invoices i where total_cents != (select coalesce(sum(amount_cents), 0) from invoice_lines l where l.invoice_id = i.id)')).toBe(0);
    expect(n("select count(*) n from jobs where agency_id is not null and status != 'upcoming' and json_extract(billing, '$.billable') = 1 and invoice_id is null")).toBe(0);
    expect(n('select count(*) n from jobs where w2_id is not null and invoice_id is not null')).toBe(0);
  });
});
