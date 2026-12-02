/**
 * Large dataset for performance work (qa/perf): a heavy user over 3 years (Dec 1, 2023 → Dec 2, 2026) — 8 agencies
 * (every billing cycle, 2 Portal agencies, one archived), 2 W-2 employers, ~3,000 jobs (every outcome, expenses, team,
 * miles, travel time, jobs crossing midnight), ~280 invoices / Reconciliation periods sent or submitted with payments
 * (full, short, in parts, late, unpaid → overdue, closed short-paid, reopened "-R1"), 60 CEUs.
 *
 * Built day by day through the real services and the engine passed in `deps` (the app's `engine` for real numbers):
 * each day sends the Drafts whose period is over, then logs and closes that day's jobs — so every total, line and
 * status is what the app itself would have stored. Deterministic (seeded). Jest / tooling only: never imported by app code.
 */
import { addDays, dayOfWeek, type LocalDate, type LocalDateTime, type RateProfile } from '@/domain';
import type { AssignmentType, ExpenseInput, JobOutcome } from '@/domain/types';

import { archiveAgency, createAgency } from '@/db/repos/agencies';
import { createCeuEntry } from '@/db/repos/ceu';
import { ensureFederalHolidays } from '@/db/repos/holidays';
import { getInvoiceWithPaid, listInvoices } from '@/db/repos/invoices';
import { updateSettings } from '@/db/repos/settings';
import { createW2Source } from '@/db/repos/w2';
import { closeAsShortPaid, finalizeInvoice, inTx, markInvoiceSent, markReconSubmitted, recordPayment, reopenInvoice } from '@/services/invoicing';
import { createJob } from '@/services/jobs';
import type { ServiceDeps } from '@/services/ports';

import { SAMPLE_AGENCIES, SAMPLE_BUSINESS, SAMPLE_CEU_CYCLE, SAMPLE_SET_ASIDE } from './sampleData';

export const LARGE_START: LocalDate = '2023-12-01';
export const LARGE_TODAY: LocalDate = '2026-12-02';
export const LARGE_NOW: LocalDateTime = '2026-12-02T10:00';

/** Small fast PRNG (mulberry32): the same seed gives the same data. */
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!,
    chance: (p: number) => next() < p,
  };
}

const plusMinutes = (start: LocalDateTime, minutes: number): LocalDateTime =>
  new Date(Date.parse(`${start}:00Z`) + minutes * 60_000).toISOString().slice(0, 16);

const at = (date: LocalDate, minute: number): LocalDateTime =>
  `${date}T${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

const base = SAMPLE_AGENCIES.lakeside.rules;
const metro = SAMPLE_AGENCIES.metro.rules;
const bridge = SAMPLE_AGENCIES.bridge.rules;
const billingOf = (b: Partial<RateProfile['billing']>, from: RateProfile = base): RateProfile['billing'] => ({ ...from.billing, ...b });

interface LargeAgency {
  key: string;
  name: string;
  color: string;
  portal: boolean;
  rules: RateProfile;
  /** Relative share of the jobs while active. */
  weight: number;
  from: LocalDate;
  /** Last day jobs come in (archived after). */
  to?: LocalDate;
  /** Days after the period end before the user sends it. */
  lag: [number, number];
  types: AssignmentType[];
}

const LARGE_AGENCIES: LargeAgency[] = [
  {
    key: 'lks',
    name: 'Lakeside Interpreting',
    color: 'blue',
    portal: false,
    rules: { ...base, billing: billingOf({ cycle: { kind: 'biweekly', anchorDate: '2023-11-27' }, nextNumber: 1 }) },
    weight: 5,
    from: LARGE_START,
    lag: [1, 4],
    types: ['medical', 'medical', 'legal', 'community'],
  },
  {
    key: 'mlls',
    name: 'Metro Legal Language Services',
    color: 'purple',
    portal: false,
    rules: { ...metro, billing: billingOf({ nextNumber: 1 }, metro) },
    weight: 3,
    from: LARGE_START,
    lag: [0, 3],
    types: ['legal', 'legal', 'community'],
  },
  {
    key: 'ban',
    name: 'Bridge Access Network',
    color: 'orange',
    portal: true,
    rules: bridge,
    weight: 3,
    from: '2025-12-01',
    lag: [1, 3],
    types: ['educational', 'community'],
  },
  {
    key: 'hml',
    name: 'Harbor Medical Language Partners',
    color: 'teal',
    portal: true,
    rules: { ...bridge, baseRateCents: 5800, minimumMinutes: 120, billing: billingOf({ cycle: { kind: 'monthly' }, netDays: 45, prefix: '' }, bridge) },
    weight: 2,
    from: LARGE_START,
    lag: [2, 6],
    types: ['medical'],
  },
  {
    key: 'sca',
    name: 'Sunrise Community Access',
    color: 'green',
    portal: false,
    rules: {
      ...base,
      baseRateCents: 5200,
      typeRatesCents: {},
      shortNotice: { enabled: false, amount: { unit: 'per_hour', cents: 0 }, underHours: 24 },
      billing: billingOf({ cycle: { kind: 'weekly', weekStartsOn: 1 }, netDays: 14, prefix: 'SCA-', nextNumber: 1001, defaultNote: '' }),
    },
    weight: 3,
    from: '2026-06-01',
    lag: [0, 2],
    types: ['community', 'other'],
  },
  {
    key: 'pcs',
    name: 'Pinecrest Schools Contract',
    color: 'yellow',
    portal: false,
    rules: { ...base, baseRateCents: 6500, typeRatesCents: {}, minimumMinutes: 180, billing: billingOf({ cycle: { kind: 'per_job' }, prefix: 'PCS-', nextNumber: 1, defaultNote: '' }) },
    weight: 0.12,
    from: LARGE_START,
    lag: [1, 5],
    types: ['educational'],
  },
  {
    key: 'vds',
    name: 'Valley Deaf Services',
    color: 'red',
    portal: false,
    rules: { ...metro, baseRateCents: 6200, typeRatesCents: { medical: 6800 }, billing: billingOf({ cycle: { kind: 'monthly' }, netDays: 30, prefix: 'VDS-', nextNumber: 1 }, metro) },
    weight: 2,
    from: '2024-06-01',
    lag: [5, 12],
    types: ['medical', 'community', 'other'],
  },
  {
    key: 'cri',
    name: 'Coastal Relay Interpreters',
    color: 'pink',
    portal: false,
    rules: { ...base, baseRateCents: 5000, billing: billingOf({ cycle: { kind: 'semi_monthly' }, netDays: 20, prefix: 'CRI-', nextNumber: 1, defaultNote: '' }) },
    weight: 3,
    from: LARGE_START,
    to: '2024-11-30',
    lag: [1, 3],
    types: ['community', 'medical'],
  },
];

const LARGE_W2 = [
  { key: 'vrs', name: 'SignLink VRS', color: 'gray', wageCents: 3200, weight: 2.5, weekends: true },
  { key: 'school', name: 'Northside School District', color: 'slate', wageCents: 3800, weight: 1.5, weekends: false },
];

const LOCATIONS = [
  'Mercy General Hospital',
  'County Courthouse, Room 3B',
  'Lakeview Clinic',
  'Northside High School',
  'City Hall',
  'Riverside Medical Center',
  'Downtown Library',
  'Westgate Community Center',
  'St. Luke Outpatient',
  'Federal Building',
  'Harbor Family Practice',
  'Oak Street Elementary',
];

const CEU_TITLES = [
  'Ethics in Medical Settings',
  'Legal Interpreting Foundations',
  'Vicarious Trauma Workshop',
  'Team Interpreting Practices',
  'DeafBlind Interpreting Basics',
  'Mental Health Interpreting',
  'VRS Best Practices',
  'Educational Interpreting Update',
];

export interface LargeSummary {
  agencies: number;
  w2: number;
  jobs: number;
  invoices: number;
  payments: number;
  ceus: number;
}

/**
 * Writes the dataset into an empty database (one transaction). `deps.today` is ignored: the build walks its own clock
 * from LARGE_START to LARGE_TODAY. Returns what it wrote.
 */
export function loadLargeDataset(deps: ServiceDeps, seed = 20261202): LargeSummary {
  const r = rng(seed);
  const sum: LargeSummary = { agencies: 0, w2: 0, jobs: 0, invoices: 0, payments: 0, ceus: 0 };

  inTx(deps, (root) => {
    const { db } = root;
    ensureFederalHolidays(db, [2023, 2024, 2025, 2026, 2027]);
    const agencyIds = new Map<string, number>();
    for (const a of LARGE_AGENCIES) {
      agencyIds.set(a.key, createAgency(db, { name: a.name, color: a.color, isPortal: a.portal, billingEmail: a.portal ? null : `billing@${a.key}.example` }, a.rules));
    }
    const w2Ids = new Map<string, number>();
    for (const w of LARGE_W2) w2Ids.set(w.key, createW2Source(db, { name: w.name, color: w.color, wageCents: w.wageCents }));
    sum.agencies = agencyIds.size;
    sum.w2 = w2Ids.size;
    const lagOf = new Map(LARGE_AGENCIES.map((a) => [agencyIds.get(a.key)!, a.lag]));
    const jobNo = new Map<string, number>();
    const sendDay = new Map<number, LocalDate>();
    let reopened = 0;

    /** Sends / submits the Drafts whose period is over and whose (random) send day has come; plans their payments. */
    const sendDue = (day: LocalDate, d: ServiceDeps) => {
      for (const inv of listInvoices(d.db, { statuses: ['draft'] })) {
        if (inv.periodEnd >= day) continue;
        let when = sendDay.get(inv.id);
        if (!when) {
          const [lo, hi] = lagOf.get(inv.agencyId) ?? [1, 3];
          when = addDays(inv.periodEnd, r.int(lo, hi));
          sendDay.set(inv.id, when);
        }
        if (when > day) continue;
        if (inv.kind === 'reconciliation') markReconSubmitted(d, inv.id, { submittedOn: day, portalRef: r.chance(0.5) ? `P${r.int(100000, 999999)}` : null });
        else {
          markInvoiceSent(d, inv.id, day);
          if (reopened < 4 && r.chance(0.02)) {
            reopenInvoice(d, inv.id);
            markInvoiceSent(d, inv.id, addDays(day, 1));
            reopened++;
          }
        }
        pay(inv.id, day, d);
      }
    };

    const pay = (invoiceId: number, sentOn: LocalDate, d: ServiceDeps) => {
      const inv = getInvoiceWithPaid(d.db, invoiceId)!;
      const due = inv.dueOn ?? addDays(sentOn, 30);
      const total = inv.totalCents;
      const plan: { on: LocalDate; cents: number }[] = [];
      // Recently sent ones (still within terms today) are paid in parts more often: some show "Partially paid".
      const roll = due >= LARGE_TODAY && r.chance(0.4) ? 0.9 : r.next();
      if (roll < 0.78) plan.push({ on: addDays(due, r.int(-14, 6)), cents: total });
      else if (roll < 0.86) plan.push({ on: addDays(due, r.int(-5, 10)), cents: total - Math.max(100, Math.round(total * r.pick([0.05, 0.1, 0.15]))) });
      else if (roll < 0.92) {
        const half = Math.round(total / 2);
        plan.push({ on: addDays(sentOn, r.int(2, 8)), cents: half }, { on: addDays(due, 12), cents: total - half }); // Partially paid until due + 12
      } else if (roll < 0.96) plan.push({ on: addDays(due, r.int(20, 45)), cents: total });
      // else: never paid → Overdue once the due date passes.
      let paid = 0;
      for (const p of plan) {
        if (p.on > LARGE_TODAY || p.cents <= 0) continue;
        recordPayment(d, invoiceId, { amountCents: p.cents, receivedOn: p.on < sentOn ? sentOn : p.on, method: r.pick(['direct_deposit', 'direct_deposit', 'check', 'zelle']), reference: r.chance(0.4) ? `TX${r.int(10000, 99999)}` : null });
        paid += p.cents;
        sum.payments++;
      }
      if (paid > 0 && paid < total && addDays(due, 60) < LARGE_TODAY && r.chance(0.6)) closeAsShortPaid(d, invoiceId);
    };

    const outcomeFor = (start: LocalDateTime, end: LocalDateTime): JobOutcome => {
      const roll = r.next();
      if (roll < 0.07) return { kind: 'cancelled', noticeAt: plusMinutes(start, -60 * r.pick([2, 10, 20, 30, 50, 60, 80, 120])) };
      if (roll < 0.1) return { kind: 'no_show' };
      const as = plusMinutes(start, r.pick([0, 0, 0, 0, 5, -10, 15]));
      let ae = plusMinutes(end, r.pick([-45, -15, 0, 0, 0, 0, 10, 20, 40]));
      if (ae <= as) ae = plusMinutes(as, 30);
      return { kind: 'completed', actualStart: as, actualEnd: ae };
    };

    const expensesFor = (reimburse: boolean): ExpenseInput[] => {
      const out: ExpenseInput[] = [];
      if (r.chance(0.15)) out.push({ kind: 'parking', amountCents: r.pick([600, 800, 1200, 1500, 2000]), reimbursable: reimburse });
      if (r.chance(0.04)) out.push({ kind: 'tolls', amountCents: r.pick([350, 525, 800]), reimbursable: reimburse });
      if (r.chance(0.03)) out.push({ kind: 'meals', amountCents: r.int(900, 2600), reimbursable: false });
      return out;
    };

    const addJob = (day: LocalDate, d: ServiceDeps, close: boolean, only?: string) => {
      const weekend = dayOfWeek(day) === 0 || dayOfWeek(day) === 6;
      const payers: { w: number; agency?: LargeAgency; w2?: (typeof LARGE_W2)[number] }[] = only
        ? LARGE_AGENCIES.filter((a) => a.key === only).map((a) => ({ w: 1, agency: a }))
        : [
            ...LARGE_AGENCIES.filter((a) => day >= a.from && (!a.to || day <= a.to)).map((a) => ({ w: a.weight, agency: a })),
            ...LARGE_W2.filter((w) => w.weekends || !weekend).map((w) => ({ w: w.weight, w2: w })),
          ];
      let x = r.next() * payers.reduce((s, p) => s + p.w, 0);
      const payer = payers.find((p) => (x -= p.w) < 0) ?? payers[0]!;

      let startMin = r.int(14, 34) * 30; // 7:00 AM – 5:00 PM
      if (r.chance(0.06)) startMin = r.int(36, 42) * 30; // evening (after hours)
      let length = r.int(2, 8) * 30;
      if (r.chance(0.01)) {
        startMin = 22 * 60; // crosses midnight
        length = 180;
      }
      const start = at(day, startMin);
      const end = plusMinutes(start, length);
      const outcome = close ? outcomeFor(start, end) : undefined;

      if (payer.w2) {
        createJob(d, { w2Id: w2Ids.get(payer.w2.key)!, type: 'vri', bookedStart: start, bookedEnd: end, ...(outcome ? { outcome: outcome.kind === 'completed' ? outcome : { kind: 'completed', actualStart: start, actualEnd: end } } : {}) });
      } else {
        const a = payer.agency!;
        const n = (jobNo.get(a.key) ?? 10000) + r.int(1, 9);
        jobNo.set(a.key, n);
        createJob(d, {
          agencyId: agencyIds.get(a.key)!,
          jobNo: r.chance(0.75) ? `${a.key.toUpperCase()}-${n}` : null,
          type: r.pick(a.types),
          bookedStart: start,
          bookedEnd: end,
          offeredAt: r.chance(0.08) ? plusMinutes(start, -60 * r.int(3, 20)) : null,
          location: r.pick(LOCATIONS),
          team: length >= 120 && r.chance(0.1),
          milesTenths: r.chance(0.45) ? r.int(40, 600) : 0,
          travelMin: a.key === 'mlls' && r.chance(0.3) ? r.int(1, 4) * 30 : 0,
          expenses: expensesFor(a.rules.reimburseParkingTollsByDefault),
          ...(outcome ? { outcome } : {}),
        });
      }
      sum.jobs++;
    };

    // ---- 3 years of history, day by day.
    for (let day = LARGE_START; day <= LARGE_TODAY; day = addDays(day, 1)) {
      const d: ServiceDeps = { ...root, today: () => day, nowIso: () => `${day}T23:00:00Z` };
      sendDue(day, d);
      const weekend = dayOfWeek(day) === 0 || dayOfWeek(day) === 6;
      const n = weekend ? (r.chance(0.45) ? r.int(1, 2) : 0) : r.int(2, 5);
      // The last 3 days keep a few unclosed jobs (Needs closing); today's are all still open.
      const recent = day >= addDays(LARGE_TODAY, -3);
      for (let i = 0; i < n; i++) addJob(day, d, day < LARGE_TODAY && !(recent && r.chance(0.4)));
      // A busy month at Metro (trial season): its October 2026 invoice runs to 60+ lines (PDF timing).
      if (!weekend && day.startsWith('2026-10-')) for (let i = 0; i < 2; i++) addJob(day, d, true, 'mlls');
    }

    // ---- Next 30 days: booked jobs.
    const d: ServiceDeps = { ...root, today: () => LARGE_TODAY, nowIso: () => `${LARGE_TODAY}T15:00:00Z` };
    for (let day = addDays(LARGE_TODAY, 1); day <= addDays(LARGE_TODAY, 30); day = addDays(day, 1)) {
      const weekend = dayOfWeek(day) === 0 || dayOfWeek(day) === 6;
      const n = weekend ? (r.chance(0.3) ? 1 : 0) : r.int(1, 3);
      for (let i = 0; i < n; i++) addJob(day, d, false);
    }

    // One Ready-to-send invoice already numbered (Finalized), the rest stay Drafts.
    const ready = listInvoices(db, { statuses: ['draft'], kind: 'invoice' }).find((i) => i.periodEnd < LARGE_TODAY);
    if (ready) finalizeInvoice(d, ready.id);

    archiveAgency(db, agencyIds.get('cri')!, '2025-01-15T12:00:00Z');

    // ---- 60 CEUs over 3 years.
    for (let i = 0; i < 60; i++) {
      createCeuEntry(db, {
        title: r.pick(CEU_TITLES),
        provider: r.chance(0.6) ? 'RID-approved sponsor' : null,
        date: addDays(LARGE_START, Math.floor((i * 1090) / 60) + r.int(0, 10)),
        ceusTenths: r.pick([2, 3, 4, 5, 6, 10, 15]),
        category: r.chance(0.6) ? 'PS' : 'GS',
        note: null,
      });
      sum.ceus++;
    }

    updateSettings(db, { onboarded: true, business: { ...SAMPLE_BUSINESS, email: 'alex@example.com' }, setAside: SAMPLE_SET_ASIDE, ceuCycle: SAMPLE_CEU_CYCLE });
    sum.invoices = listInvoices(db).length;
  });
  return sum;
}
