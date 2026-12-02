/**
 * Runs a write from a screen: the service call, then `onDone`; on failure an error snackbar + haptic (never throws,
 * never logs invoice data). Services run their own transaction (one per call — A008 B-53).
 */
import { t } from '@/i18n';
import { appDeps, type ServiceDeps } from '@/services';
import { haptics, showSnackbar } from '@/ui';

export function runWrite<T>(fn: (deps: ServiceDeps) => T, onDone?: (result: T) => void): boolean {
  let result: T;
  try {
    result = fn(appDeps());
  } catch {
    haptics.error();
    showSnackbar({ message: t('invoices:common.saveFailed') });
    return false;
  }
  onDone?.(result);
  return true;
}
