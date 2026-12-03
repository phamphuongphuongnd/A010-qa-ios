/**
 * The phone's PdfPort: expo-print (US Letter) → src/files (documentDirectory/invoices) → cache copy with the friendly
 * name → expo-sharing / expo-mail-composer. Jest never loads this file. Never logs HTML or file contents.
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as MailComposer from 'expo-mail-composer';
import * as Print from 'expo-print';

import { invoiceFiles } from '@/files';
import { shareFile } from '@/share/native';

import { makeInvoicePdfActions, type PdfPort } from './invoicePdf';

/** US Letter in points. */
const LETTER = { width: 612, height: 792 };

export const expoPdfPort: PdfPort = {
  async print(html) {
    const { uri, numberOfPages } = await Print.printToFileAsync({ html, ...LETTER });
    return { uri, pages: numberOfPages };
  },
  save: (tempUri, number) => invoiceFiles.saveInvoicePdf(tempUri, number),
  async copyForShare(path, fileName) {
    const dir = new Directory(Paths.cache, 'share');
    dir.create({ idempotent: true, intermediates: true });
    const target = new File(dir, fileName);
    if (target.exists) target.delete();
    new File(invoiceFiles.uri(path)).copy(target);
    return target.uri;
  },
  async share(uri, dialogTitle) {
    const shown = await shareFile(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
    if (!shown) throw new Error('Sharing is not available');
  },
  mailAvailable: () => MailComposer.isAvailableAsync().catch(() => false),
  async compose(opts) {
    await MailComposer.composeAsync(opts);
  },
};

export const invoicePdf = makeInvoicePdfActions(expoPdfPort);
