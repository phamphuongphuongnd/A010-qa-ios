/**
 * The app's billing engine: the pure functions of src/domain (1B) behind the port the services use (1C).
 * Tests can still inject a fake through `BillingEngine` (src/services/testing).
 */
import { billJob, dueDate, periodFor } from '@/domain';

import type { BillingEngine } from './ports';

export const engine: BillingEngine = { billJob, periodFor, dueDate };
