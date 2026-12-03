/**
 * S-13 actions behind a small port (./native.ts on the phone, a fake in Jest): make the PDF (HTML → expo-print →
 * `invoices/{number}.pdf`), share it under its friendly name, or open the mail composer with it attached.
 */
import type { InvoiceDoc } from '@/features/invoices/document';
import { t } from '@/i18n';

import { invoiceHtml } from './invoiceHtml';

export interface PdfPort {
  /** HTML → temporary PDF file. */
  print(html: string): Promise<{ uri: string; pages: number }>;
  /** Moves the temporary file to `invoices/{number}.pdf`; returns the relative path. */
  save(tempUri: string, number: string): string;
  /** Copy of a stored PDF in the cache under `fileName` (what the share sheet / mail shows); returns its URI. */
  copyForShare(path: string, fileName: string): Promise<string>;
  share(uri: string, dialogTitle: string): Promise<void>;
  mailAvailable(): Promise<boolean>;
  /** Resolves when the composer closes (sent / saved / cancelled — Android can't tell). */
  compose(opts: { recipients: string[]; subject: string; body: string; attachments: string[] }): Promise<void>;
}

export interface MadePdf {
  path: string;
  pages: number;
}

export function makeInvoicePdfActions(port: PdfPort) {
  return {
    /** Prints the invoice and stores it; returns the relative path to save on the invoice row. */
    async make(doc: InvoiceDoc): Promise<MadePdf> {
      const { uri, pages } = await port.print(invoiceHtml(doc));
      return { path: port.save(uri, doc.number), pages };
    },
    async share(doc: InvoiceDoc, path: string): Promise<void> {
      const uri = await port.copyForShare(path, doc.fileName);
      await port.share(uri, t('invoices:s13.shareTitle', { file: doc.fileName }));
    },
    /**
     * Mail with the PDF attached (recipient = the agency's billing email, empty when there is none). No mail app → the
     * share sheet instead; returns 'shared' then so the screen can say so.
     */
    async email(doc: InvoiceDoc, path: string): Promise<'mail' | 'shared'> {
      const uri = await port.copyForShare(path, doc.fileName);
      const name = doc.from.yourName.trim() || doc.from.businessName.trim();
      if (!(await port.mailAvailable())) {
        await port.share(uri, t('invoices:s13.shareTitle', { file: doc.fileName }));
        return 'shared';
      }
      await port.compose({
        recipients: doc.billTo.email ? [doc.billTo.email] : [],
        subject: t('invoices:s13.mailSubject', { number: doc.number, name, period: doc.periodLabel }),
        body: t('invoices:s13.mailBody', { number: doc.number, period: doc.periodLabel }),
        attachments: [uri],
      });
      return 'mail';
    },
  };
}

export type InvoicePdfActions = ReturnType<typeof makeInvoicePdfActions>;
