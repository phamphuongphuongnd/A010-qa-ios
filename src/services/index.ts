/**
 * Services over the data layer (1C). Every function takes `ServiceDeps` first — on the phone `appDeps()`:
 * `closeJob(appDeps(), jobId, { outcome })`. Tests build deps with `makeTestDb()` + `makeFakeEngine()` and import the
 * service files directly (this index opens the real database).
 */
import { db } from '@/db/client';

import { engine } from './engine';
import type { ServiceDeps } from './ports';
import { localDateOf } from './time';

export function appDeps(): ServiceDeps {
  return { db, engine, today: () => localDateOf(new Date()), nowIso: () => new Date().toISOString() };
}

export type { BillingEngine, ServiceDeps } from './ports';
export { ServiceError, type ServiceErrorCode } from './errors';
export { afterJobLeft, closeAsShortPaid, deletePayment, draftInvoiceIds, finalizeInvoice, findTarget, inTx, invoiceBalance, invoiceStatus, jobIdsOnDraftInvoices, markInvoiceSent, markReconSubmitted, outstandingSummary, rebuildLines, recordPayment, reopenInvoice, updateInvoiceText } from './invoicing';
export type { InvoiceDisplayStatus, PaymentResult, Target } from './invoicing';
export { closeJob, createJob, deleteJob, jobLock, previewJob, recalculateJob, recalculateJobs, reopenJob, toJobInput, updateJob, setJobPortalEntered, markJobsPortalEntered, clearJobsPortalEntered, setJobOverrunTold } from './jobs';
export type { CloseJobInput, CloseResult, JobFields, JobLock } from './jobs';
export { countJobsToRecalculate, saveRateProfile } from './rates';
export { centsFor, dateOf, localDateOf, localDateTimeOf, spanMinutes } from './time';
