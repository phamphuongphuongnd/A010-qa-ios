import { getRateProfile, setRateProfile } from '@/db/repos/agencies';
import { rawValue } from '@/db/raw';
import { agencyId, invoicesOf, sampleDeps, TODAY } from '@/features/testing/sampleDb';
import { todayRest } from '@/features/today/today';
import { planNotifications } from '@/notifications/plan';
import { planInput } from '@/notifications/sync';
import type { ServiceDeps } from '@/services/ports';

import { deadlineText, invoiceDeadline } from '../deadline';
import { invoiceDetail } from '../model';

let deps: ServiceDeps;
beforeEach(() => {
  deps = sampleDeps();
});

function setWindow(name: string, days: number | null) {
  const id = agencyId(deps.db, name);
  const rules = getRateProfile(deps.db, id);
  setRateProfile(deps.db, id, { ...rules, billing: { ...rules.billing, submitWithinDays: days } });
}

/** Lakeside's Nov 16–29 draft (7 jobs, ready to send on Dec 2); its earliest booked end is Nov 17. */
const lakesideDraft = () => invoicesOf(deps.db, 'Lakeside')[1];
const earliestEnd = (id: number) => String(rawValue(deps.db, 'select min(booked_end) from jobs where invoice_id = ?', [id])).slice(0, 10);

describe('E1 submit deadline', () => {
  it('no window → no deadline anywhere', () => {
    const inv = lakesideDraft();
    expect(invoiceDeadline(deps.db, inv.id, null, TODAY)).toBeNull();
    expect(invoiceDetail(deps.db, inv.id, TODAY)!.deadline).toBeNull();
  });

  it('earliest booked end + N days, with the wording for far / near / today / past', () => {
    const inv = lakesideDraft();
    expect(earliestEnd(inv.id)).toBe('2026-11-17');
    const at = (days: number) => invoiceDeadline(deps.db, inv.id, days, TODAY)!;
    expect(at(30)).toMatchObject({ date: '2026-12-17', daysLeft: 15, warn: false, past: false });
    expect(deadlineText(at(30))).toBe('Send by Thu, Dec 17');
    expect(deadlineText(at(30), 'short')).toBe('Send by Dec 17');
    expect(at(17)).toMatchObject({ date: '2026-12-04', daysLeft: 2, warn: true });
    expect(deadlineText(at(17))).toBe('Send by Fri, Dec 4 · 2 days left');
    expect(deadlineText(at(16))).toBe('Send by Thu, Dec 3 · 1 day left');
    expect(deadlineText(at(15))).toBe('Send by today');
    expect(at(10)).toMatchObject({ date: '2026-11-27', daysLeft: -5, warn: true, past: true });
    expect(deadlineText(at(10))).toBe('Past the agency’s 10-day window — ask the agency before sending');
    expect(deadlineText(at(10), 'short')).toBe('Past the agency’s 10-day window');
  });

  it('counts the jobs that share the earliest deadline', () => {
    const inv = lakesideDraft();
    const d = invoiceDeadline(deps.db, inv.id, 30, TODAY)!;
    expect(d.jobs).toBeGreaterThanOrEqual(1);
  });

  it('S-12 model carries it only while unsent', () => {
    setWindow('Lakeside', 30);
    const draft = invoiceDetail(deps.db, lakesideDraft().id, TODAY)!;
    expect(draft.deadline).toMatchObject({ date: '2026-12-17', days: 30 });
    const sent = invoicesOf(deps.db, 'Lakeside')[0];
    expect(invoiceDetail(deps.db, sent.id, TODAY)!.deadline).toBeNull();
  });

  it("Today's Ready to send rows carry the deadline; an agency without a window shows none", () => {
    setWindow('Lakeside', 16);
    const rows = todayRest(deps.db, `${TODAY}T10:00`).invoices;
    const lakeside = rows.find((r) => r.id === lakesideDraft().id)!;
    expect(lakeside.sendBy && deadlineText(lakeside.sendBy, 'short')).toBe('Send by Dec 3 · 1 day left');
    expect(rows.filter((r) => r.id !== lakeside.id && r.sendBy).length).toBe(0);
  });

  it('plans one reminder the day before the earliest deadline, 9:00 AM', () => {
    setWindow('Lakeside', 20); // Nov 17 + 20 → Dec 7
    const now = new Date(2026, 11, 2, 10, 0);
    const plan = planNotifications(planInput(deps.db), now).filter((n) => n.id.includes('deadline'));
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ title: 'Send before the deadline' });
    expect(plan[0].body).toMatch(/^\d+ jobs? for Lakeside must be sent by Dec 7\.$/);
    expect(plan[0].at).toEqual(new Date(2026, 11, 6, 9, 0));
    // deadline tomorrow or earlier: the day-before slot has passed, nothing is scheduled
    setWindow('Lakeside', 16);
    expect(planNotifications(planInput(deps.db), now).filter((n) => n.id.includes('deadline'))).toHaveLength(0);
  });
});
