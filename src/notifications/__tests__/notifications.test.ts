import { getSettings, updateSettings } from '@/db/repos/settings';
import { sampleDeps } from '@/features/testing/sampleDb';

import { makeFakeNotifications } from '../adapter';
import { planNotifications, type PlanInput } from '../plan';
import { cancelAllScheduled, ensureNotificationPermission, planInput, readSwitches, syncNotifications, writeReminders } from '../sync';

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min);
const body = (plan: { body: string }[]) => plan.map((n) => n.body);

describe('§6 plan on the sample', () => {
  const { db } = sampleDeps();

  it('Dec 2, 10:00 AM: needs closing today (2 jobs), overdue LKS-100 / Bridge later, Metro Dec period end', () => {
    const plan = planNotifications(planInput(db), at(2026, 12, 2));
    expect(plan[0]).toMatchObject({ id: 'tb-close-2026-12-02', body: '2 jobs from today still need closing.', url: '/' });
    expect(plan[0].at).toEqual(at(2026, 12, 2, 19));
    expect(body(plan)).toContain('1 job from today still needs closing.');
    expect(body(plan)).toContain('LKS-100 is overdue — $120.00 was due Dec 16.');
    expect(body(plan)).toContain('Bridge Nov 16–30 is overdue — $298.50 was due Dec 31.');
    expect(body(plan)).toContain('Metro’s period ended — invoice Dec 2026 is ready ($199.57).');
    expect(plan.find((n) => n.id.startsWith('tb-overdue-'))!.at).toEqual(at(2026, 12, 17, 9));
    expect(plan.some((n) => n.id === 'tb-backup')).toBe(false); // sample only, never backed up
  });

  it('Nov 16, 10:00 AM: the §6 texts for MLLS-6 overdue and Lakeside period end', () => {
    const plan = planNotifications(planInput(db), at(2026, 11, 16));
    expect(body(plan)).toContain('MLLS-6 is overdue — $637.50 was due Nov 16.');
    const lks = plan.find((n) => n.body.startsWith('Lakeside’s period ended — invoice Nov 16–29'))!;
    expect(lks.body).toBe('Lakeside’s period ended — invoice Nov 16–29 is ready ($978.00).');
    expect(lks.at).toEqual(at(2026, 11, 30, 9));
    expect(lks.url).toMatch(/^\/invoices\/\d+$/);
  });

  it('switches off → nothing of that kind; close time setting moves the reminder', () => {
    writeReminders(db, { needsClosing: true, needsClosingMinute: 20 * 60 + 30 });
    expect(readSwitches(db).closeMinute).toBe(1230);
    expect(planNotifications(planInput(db), at(2026, 12, 2))[0].at).toEqual(at(2026, 12, 2, 20, 30));
    writeReminders(db, { overdue: false, needsClosing: false, periodEnd: false });
    expect(planNotifications(planInput(db), at(2026, 12, 2))).toEqual([]);
    expect(getSettings(db).reminders).toMatchObject({ overdue: false, needsClosing: false, periodEnd: false, backup: true });
  });
});

describe('pure plan', () => {
  const base: PlanInput = {
    switches: { periodEnd: true, overdue: true, needsClosing: true, backup: true, closeMinute: 1140 },
    invoices: [],
    openJobs: [],
    lastBackupAt: null,
    firstDataAt: null,
  };

  it('portal period ready to submit; agency reminder off is respected', () => {
    const inv = {
      id: 7,
      recon: true,
      agencyName: 'Bridge Access Network',
      remindAtPeriodEnd: true,
      stored: 'draft' as const,
      periodStart: '2026-11-16',
      periodEnd: '2026-11-30',
      number: null,
      totalCents: 29850,
      paidCents: 0,
      dueOn: null,
    };
    const plan = planNotifications({ ...base, invoices: [inv] }, at(2026, 11, 20));
    expect(plan).toEqual([expect.objectContaining({ body: 'Bridge: Nov 16–30 is ready to submit in their portal ($298.50).', url: '/recon/7' })]);
    expect(planNotifications({ ...base, invoices: [{ ...inv, remindAtPeriodEnd: false }] }, at(2026, 11, 20))).toEqual([]);
  });

  it('backup: 31 days after the last backup at 10:00, then weekly', () => {
    const last = at(2026, 11, 1, 15).toISOString();
    const plan = planNotifications({ ...base, lastBackupAt: last }, at(2026, 11, 20));
    expect(plan).toEqual([expect.objectContaining({ id: 'tb-backup', body: 'Time to back up — last backup 31 days ago.', url: '/settings/backup' })]);
    expect(plan[0].at).toEqual(at(2026, 12, 2, 10));
    const later = planNotifications({ ...base, lastBackupAt: last }, at(2026, 12, 3));
    expect(later[0].at).toEqual(at(2026, 12, 9, 10));
    expect(planNotifications({ ...base, firstDataAt: last }, at(2026, 11, 20))[0].body).toBe('Time to back up — you haven’t made a backup yet.');
  });

  it('a job ending after the reminder time is not counted', () => {
    const plan = planNotifications({ ...base, openJobs: [{ bookedStart: '2026-12-02T18:00', bookedEnd: '2026-12-02T20:00' }] }, at(2026, 12, 2));
    expect(plan).toEqual([]);
  });
});

describe('sync + permission', () => {
  it('schedules only when granted, cancels stale ones, asks once', async () => {
    const { db } = sampleDeps();
    const fake = makeFakeNotifications('undetermined');
    await syncNotifications(db, fake.adapter, at(2026, 12, 2));
    expect(fake.scheduled.size).toBe(0);
    expect(await ensureNotificationPermission(db, fake.adapter)).toBe(true);
    expect(getSettings(db).notificationsAsked).toBe(true);
    await fake.adapter.schedule({ id: 'tb-overdue-999', title: '', body: '', at: new Date(), url: '/' });
    await fake.adapter.schedule({ id: 'other', title: '', body: '', at: new Date(), url: '/' });
    const plan = await syncNotifications(db, fake.adapter, at(2026, 12, 2));
    expect([...fake.scheduled.keys()].sort()).toEqual(['other', ...plan.map((n) => n.id)].sort());
    const denied = makeFakeNotifications('denied');
    expect(await ensureNotificationPermission(db, denied.adapter)).toBe(false);
    expect(denied.asked()).toBe(0);
    updateSettings(db, { notificationsAsked: false });
    await cancelAllScheduled(fake.adapter);
    expect([...fake.scheduled.keys()]).toEqual(['other']);
  });

  it('perf2: a sync with nothing changed schedules nothing again; cancelled ones are scheduled again', async () => {
    const { db } = sampleDeps();
    const fake = makeFakeNotifications('granted');
    const plan = await syncNotifications(db, fake.adapter, at(2026, 12, 2));
    expect(plan.length).toBeGreaterThan(0);
    const calls: string[] = [];
    const schedule = fake.adapter.schedule.bind(fake.adapter);
    fake.adapter.schedule = async (n) => {
      calls.push(n.id);
      return schedule(n);
    };
    await syncNotifications(db, fake.adapter, at(2026, 12, 2));
    expect(calls).toEqual([]);
    await cancelAllScheduled(fake.adapter);
    await syncNotifications(db, fake.adapter, at(2026, 12, 2));
    expect(calls.sort()).toEqual(plan.map((n) => n.id).sort());
  });
});
