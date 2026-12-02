/**
 * Job writes with their feedback (product.md §5.0): close / create-done / delete, then a snackbar with a 5-second Undo
 * and "View". Undo puts the job back exactly as it was before (outcome, travel, surcharges, note, expenses).
 */
import type { ExpenseInput, JobOutcome } from '@/domain';

import { getInvoice } from '@/db/repos/invoices';
import { getJobWithExpenses, type JobWithExpenses } from '@/db/repos/jobs';
import type { AppDb } from '@/db/types';
import { t } from '@/i18n';
import { routes } from '@/routes';
import { closeJob, createJob, deleteJob, reopenJob, updateJob, type CloseJobInput, type CloseResult, type JobFields } from '@/services/jobs';
import type { ServiceDeps } from '@/services/ports';
import { ServiceError } from '@/services/errors';
import { router } from '@/services/router';
import { formatUsd } from '@/domain';
import { haptics, showSnackbar } from '@/ui';

import { payerOf, shortName, shortPeriod } from './model';

/** Copy shown for a refused action. */
export function errorText(e: unknown): string {
  if (e instanceof ServiceError) {
    if (e.code === 'job_locked') return t('jobs:errors.locked');
    if (e.code === 'no_payer') return t('jobs:s03.errors.payer');
    if (e.code === 'not_found') return t('jobs:errors.notFound');
  }
  return t('jobs:errors.generic');
}

const toInput = (e: JobWithExpenses['expenses'][number]): ExpenseInput => ({
  kind: e.kind,
  amountCents: e.amountCents,
  reimbursable: e.reimbursable,
  ...(e.note ? { note: e.note } : {}),
});

/** The outcome a closed job has now (for Undo / re-create). */
export function outcomeOf(job: JobWithExpenses): JobOutcome | null {
  switch (job.status) {
    case 'completed':
      return { kind: 'completed', actualStart: job.actualStart ?? job.bookedStart, actualEnd: job.actualEnd ?? job.bookedEnd };
    case 'cancelled':
      return { kind: 'cancelled', noticeAt: job.cancelNoticeAt ?? job.bookedStart };
    case 'no_show':
      return { kind: 'no_show' };
    default:
      return null;
  }
}

/** Every field of a job as S-03 takes it (re-create after a deleted job's Undo). */
export function fieldsOf(job: JobWithExpenses): JobFields {
  return {
    agencyId: job.agencyId,
    w2Id: job.w2Id,
    jobNo: job.jobNo,
    type: job.type,
    bookedStart: job.bookedStart,
    bookedEnd: job.bookedEnd,
    offeredAt: job.offeredAt,
    location: job.location,
    note: job.note,
    team: job.team,
    milesTenths: job.milesTenths,
    travelMin: job.travelMin,
    surchargeOverrides: job.surchargeOverrides ?? {},
  };
}

/** Puts a job back as `before` (snapshot taken before a close / change of outcome). */
export function restoreJob(deps: ServiceDeps, before: JobWithExpenses): void {
  const extra = {
    team: before.team,
    milesTenths: before.milesTenths,
    travelMin: before.travelMin,
    surchargeOverrides: before.surchargeOverrides ?? {},
    note: before.note,
    expenses: before.expenses.map(toInput),
  };
  const outcome = outcomeOf(before);
  if (outcome) {
    closeJob(deps, before.id, { outcome, ...extra });
    return;
  }
  reopenJob(deps, before.id);
  updateJob(deps, before.id, extra);
}

/** "Added to Lakeside invoice (Nov 16–29)" / "… portal period …"; null when the job reached no invoice. */
export function invoiceMessage(db: AppDb, res: CloseResult, agencyName: string): string | null {
  if (res.invoiceId === null) return null;
  const inv = getInvoice(db, res.invoiceId);
  if (!inv) return null;
  const key = inv.kind === 'reconciliation' ? 'jobs:snack.addedPortal' : 'jobs:snack.added';
  return t(key, { agency: shortName(agencyName), period: shortPeriod(inv.periodStart, inv.periodEnd) });
}

function viewInvoice(db: AppDb, invoiceId: number) {
  const inv = getInvoice(db, invoiceId);
  if (!inv) return;
  router.push(inv.kind === 'reconciliation' ? routes.recon(invoiceId) : routes.invoice(invoiceId));
}

function undoAction(run: () => void) {
  return {
    label: t('ui:snackbar.undo'),
    onPress: () => {
      try {
        run();
      } catch (e) {
        showSnackbar({ message: errorText(e) });
      }
    },
  };
}

/** Message after closing: invoice it went on, "Saved — not billable (…)", or a W-2 shift. */
export function closedMessage(db: AppDb, res: CloseResult, agencyName: string, notBillable?: string): string {
  const added = invoiceMessage(db, res, agencyName);
  if (added) return added;
  if (res.billing && !res.billing.billable) return notBillable ? t('jobs:snack.notBillableWhy', { why: notBillable.charAt(0).toLowerCase() + notBillable.slice(1) }) : t('jobs:snack.notBillable');
  if (res.billing === null && res.totalCents > 0) return t('jobs:snack.w2Logged', { amount: formatUsd(res.totalCents) });
  return t('jobs:snack.saved');
}

/**
 * S-04 Complete / S-05 Save / "Change outcome": closes the job, light haptic on Complete, snackbar [Undo] [View].
 * Throws a ServiceError (job_locked…) for the sheet to show.
 */
export function closeWithUndo(deps: ServiceDeps, jobId: number, input: CloseJobInput, opts: { notBillable?: string } = {}): CloseResult {
  const before = getJobWithExpenses(deps.db, jobId);
  if (!before) throw new ServiceError('not_found');
  const res = closeJob(deps, jobId, input);
  if (input.outcome.kind === 'completed') haptics.success();
  const payer = payerOf(deps.db, before);
  const actions = [undoAction(() => restoreJob(deps, before))];
  if (res.invoiceId !== null) {
    const id = res.invoiceId;
    actions.push({ label: t('ui:snackbar.view'), onPress: () => viewInvoice(deps.db, id) });
  }
  showSnackbar({ message: closedMessage(deps.db, res, payer?.name ?? '', opts.notBillable), actions });
  return res;
}

/** S-03 "Already done" Save: creates the job closed at once; Undo deletes it. */
export function createDoneWithUndo(
  deps: ServiceDeps,
  fields: JobFields,
  extra: { expenses: ExpenseInput[]; outcome: JobOutcome },
): { jobId: number; close: CloseResult | null } {
  const res = createJob(deps, { ...fields, ...extra });
  haptics.success();
  const payer = payerOf(deps.db, fields as { agencyId: number | null; w2Id: number | null });
  const actions = [undoAction(() => deleteJob(deps, res.jobId))];
  if (res.close?.invoiceId != null) {
    const id = res.close.invoiceId;
    actions.push({ label: t('ui:snackbar.view'), onPress: () => viewInvoice(deps.db, id) });
  }
  showSnackbar({ message: res.close ? closedMessage(deps.db, res.close, payer?.name ?? '') : t('jobs:snack.saved'), actions });
  return res;
}

/** "Delete job" (S-03, S-07 swipe): Undo re-creates it (a closed one is billed again with the agency's rules). */
export function deleteWithUndo(deps: ServiceDeps, jobId: number): void {
  const before = getJobWithExpenses(deps.db, jobId);
  if (!before) return;
  deleteJob(deps, jobId);
  showSnackbar({
    message: t('jobs:snack.deleted'),
    actions: [
      undoAction(() => {
        const outcome = outcomeOf(before);
        createJob(deps, { ...fieldsOf(before), expenses: before.expenses.map(toInput), isSample: before.isSample, ...(outcome ? { outcome } : {}) });
      }),
    ],
  });
}
