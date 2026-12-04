/** A refused action the screen explains (codes, not copy: the i18n strings live with the screens). */
export type ServiceErrorCode =
  | 'not_found'
  | 'job_locked'
  | 'no_payer'
  | 'invoice_not_draft'
  | 'invoice_empty'
  | 'invoice_wrong_kind'
  | 'invoice_not_sent'
  | 'invoice_cannot_reopen'
  | 'invoice_not_short'
  | 'bad_amount'
  | 'series_empty'
  | 'series_too_long';

export class ServiceError extends Error {
  constructor(
    readonly code: ServiceErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}
