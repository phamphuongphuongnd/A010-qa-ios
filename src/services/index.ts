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
export * from './invoicing';
export * from './jobs';
export * from './rates';
export { centsFor, dateOf, localDateOf, localDateTimeOf, spanMinutes } from './time';
