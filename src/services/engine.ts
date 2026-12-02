/**
 * The app's billing engine.
 * TODO(merge 1B): replace the body with the real engine from src/domain (same signatures as `BillingEngine`), e.g.
 *   import { billJob, periodFor, dueDate } from '@/domain/...';
 *   export const engine: BillingEngine = { billJob, periodFor, dueDate };
 */
import type { BillingEngine } from './ports';

const notWired = (): never => {
  throw new Error('Billing engine not wired yet (merge 1B)');
};

export const engine: BillingEngine = { billJob: notWired, periodFor: notWired, dueDate: notWired };
