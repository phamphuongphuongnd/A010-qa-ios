/** Hooks shared by the S3 screens. */
import { localDateOf } from '@/services/time';
import { useClock } from '@/services/clock';

/** The phone's local date, refreshed every minute and when the app comes back (overdue / ready change at midnight). */
export function useToday(): string {
  return localDateOf(useClock());
}
