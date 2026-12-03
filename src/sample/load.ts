/**
 * S-01 "Explore with sample data" and More › "Remove sample data" (product.md §8). Every row is marked `is_sample`;
 * history invoices are written as they are (lines + totals of §8.2/§8.3), the §8.2 jobs are closed through the billing
 * engine like real ones. Settings are filled only where the user left them empty, and reset on removal only while
 * they still hold the sample values.
 */
import { eq, inArray, or } from 'drizzle-orm';

import type { JobBilling, LocalDateTime } from '@/domain/types';

import { createAgency } from '@/db/repos/agencies';
import { ensureFederalHolidays } from '@/db/repos/holidays';
import { insertInvoice, invoicesForPeriod } from '@/db/repos/invoices';
import { insertJob } from '@/db/repos/jobs';
import { insertPayment } from '@/db/repos/payments';
import { DEFAULT_SETTINGS, getSettings, updateSettings, type AppSettings } from '@/db/repos/settings';
import { createW2Source } from '@/db/repos/w2';
import { agencies, ceuEntries, invoices, jobs, w2Sources } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { inTx, markReconSubmitted, rebuildLines } from '@/services/invoicing';
import { createJob } from '@/services/jobs';
import type { ServiceDeps } from '@/services/ports';

import {
  SAMPLE_AGENCIES,
  SAMPLE_BUSINESS,
  SAMPLE_CEU_CYCLE,
  SAMPLE_CEUS,
  SAMPLE_HISTORY,
  SAMPLE_JOBS,
  SAMPLE_OPEN_JOBS,
  SAMPLE_SET_ASIDE,
  SAMPLE_SUBMITTED_RECON,
  SAMPLE_W2,
  SAMPLE_W2_JOBS,
  type SampleAgencyKey,
} from './sampleData';

const plusMinutes = (start: LocalDateTime, minutes: number): LocalDateTime => {
  const d = new Date(Date.parse(`${start}:00Z`) + minutes * 60_000);
  return d.toISOString().slice(0, 16);
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Loads the sample once (no-op while it is loaded). Returns false when it was already there. */
export function loadSampleData(deps: ServiceDeps): boolean {
  if (getSettings(deps.db).sampleLoaded) return false;
  inTx(deps, (d) => {
    const { db } = d;
    ensureFederalHolidays(db, [2025, 2026, 2027]);

    const ids = {} as Record<SampleAgencyKey, number>;
    for (const key of Object.keys(SAMPLE_AGENCIES) as SampleAgencyKey[]) {
      const a = SAMPLE_AGENCIES[key];
      ids[key] = createAgency(db, { name: a.name, color: a.color, isPortal: a.isPortal, billingEmail: a.billingEmail, isSample: true }, a.rules);
    }
    const w2Id = createW2Source(db, { ...SAMPLE_W2, isSample: true });

    // History: written as sent / submitted, with their payments.
    for (const h of SAMPLE_HISTORY) {
      const rules = SAMPLE_AGENCIES[h.agency].rules;
      const invoiceId = insertInvoice(db, {
        agencyId: ids[h.agency],
        kind: h.number ? 'invoice' : 'reconciliation',
        periodStart: h.periodStart,
        periodEnd: h.periodEnd,
        number: h.number,
        status: h.status,
        issuedOn: h.status === 'sent' ? h.on : null,
        submittedOn: h.status === 'submitted' ? h.on : null,
        dueOn: h.dueOn,
        note: rules.billing.defaultNote || null,
        isSample: true,
      });
      for (const j of h.jobs) {
        const start = `${j.date}T09:00`;
        const end = plusMinutes(start, j.minutes);
        const billing: JobBilling = {
          billable: true,
          billableMinutes: j.minutes,
          lines: [{ group: 'service', minutes: j.minutes, rateCents: j.rateCents, amountCents: j.amountCents, tags: j.noShow ? ['no_show'] : j.team ? ['team'] : [] }],
          totalCents: j.amountCents,
          surcharges: [],
        };
        insertJob(db, {
          agencyId: ids[h.agency],
          type: j.type,
          bookedStart: start,
          bookedEnd: end,
          team: j.team ?? false,
          status: j.noShow ? 'no_show' : 'completed',
          actualStart: j.noShow ? null : start,
          actualEnd: j.noShow ? null : end,
          ruleSnapshot: rules,
          billing,
          totalCents: j.amountCents,
          invoiceId,
          closedAt: `${j.date}T23:00:00Z`,
          isSample: true,
        });
      }
      rebuildLines(db, invoiceId);
      for (const p of h.payments) insertPayment(db, { invoiceId, receivedOn: p.receivedOn, amountCents: p.amountCents, method: 'direct_deposit' });
    }

    // §8.2 jobs, closed like the user would.
    for (const j of SAMPLE_JOBS) {
      createJob(d, {
        agencyId: ids[j.agency],
        type: j.type,
        team: j.team,
        bookedStart: j.bookedStart,
        bookedEnd: j.bookedEnd,
        milesTenths: j.milesTenths,
        travelMin: j.travelMin,
        expenses: j.expenses,
        outcome: j.outcome,
        isSample: true,
      });
    }
    for (const w of SAMPLE_W2_JOBS) {
      createJob(d, { w2Id, type: 'vri', ...w, outcome: { kind: 'completed', actualStart: w.bookedStart, actualEnd: w.bookedEnd }, isSample: true });
    }
    for (const o of SAMPLE_OPEN_JOBS) {
      const payer = o.payer === 'w2' ? { w2Id } : { agencyId: ids[o.payer] };
      createJob(d, { ...payer, type: o.type, bookedStart: o.bookedStart, bookedEnd: o.bookedEnd, jobNo: o.jobNo, isSample: true });
    }

    const recon = invoicesForPeriod(db, ids[SAMPLE_SUBMITTED_RECON.agency], 'reconciliation', SAMPLE_SUBMITTED_RECON.periodStart)[0];
    if (recon) markReconSubmitted(d, recon.id, { submittedOn: SAMPLE_SUBMITTED_RECON.submittedOn });

    for (const c of SAMPLE_CEUS) db.insert(ceuEntries).values({ ...c, isSample: true }).run();

    const s = getSettings(db);
    const patch: Partial<AppSettings> = { onboarded: true, sampleLoaded: true };
    if (same(s.business, DEFAULT_SETTINGS.business)) patch.business = SAMPLE_BUSINESS;
    if (same(s.setAside, DEFAULT_SETTINGS.setAside)) patch.setAside = SAMPLE_SET_ASIDE;
    if (s.ceuCycle === null) patch.ceuCycle = SAMPLE_CEU_CYCLE;
    updateSettings(db, patch);
  });
  return true;
}

/**
 * Removes every sample row — and anything the user added to a sample agency / employer (its jobs and invoices go with
 * it). Holidays stay. Returns the PDF paths of the deleted invoices for the caller to delete (`invoiceFiles`).
 */
export function removeSampleData(db: AppDb): { pdfPaths: string[] } {
  return db.transaction((tx) => {
    const agencyIds = tx.select({ id: agencies.id }).from(agencies).where(eq(agencies.isSample, true)).all().map((r) => r.id);
    const w2Ids = tx.select({ id: w2Sources.id }).from(w2Sources).where(eq(w2Sources.isSample, true)).all().map((r) => r.id);
    const invWhere = agencyIds.length ? or(eq(invoices.isSample, true), inArray(invoices.agencyId, agencyIds)) : eq(invoices.isSample, true);
    const pdfPaths = tx
      .select({ p: invoices.pdfPath })
      .from(invoices)
      .where(invWhere)
      .all()
      .flatMap((r) => (r.p ? [r.p] : []));
    tx.delete(invoices).where(invWhere).run();
    const jobConds = [eq(jobs.isSample, true)];
    if (agencyIds.length) jobConds.push(inArray(jobs.agencyId, agencyIds));
    if (w2Ids.length) jobConds.push(inArray(jobs.w2Id, w2Ids));
    tx.delete(jobs).where(or(...jobConds)).run();
    tx.delete(agencies).where(eq(agencies.isSample, true)).run();
    tx.delete(w2Sources).where(eq(w2Sources.isSample, true)).run();
    tx.delete(ceuEntries).where(eq(ceuEntries.isSample, true)).run();

    const s = getSettings(tx as unknown as AppDb);
    const patch: Partial<AppSettings> = { sampleLoaded: false };
    if (same(s.business, SAMPLE_BUSINESS)) patch.business = DEFAULT_SETTINGS.business;
    if (same(s.setAside, SAMPLE_SET_ASIDE)) patch.setAside = DEFAULT_SETTINGS.setAside;
    if (same(s.ceuCycle, SAMPLE_CEU_CYCLE)) patch.ceuCycle = null;
    updateSettings(tx as unknown as AppDb, patch);
    return { pdfPaths };
  });
}
