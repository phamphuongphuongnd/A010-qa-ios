/** Invoice PDFs on the phone: `invoiceFiles.saveInvoicePdf(printUri, 'LKS-101')` → 'invoices/LKS-101.pdf'. */
import { makeInvoiceFiles } from './files';
import { expoFileAdapter } from './native';

export const invoiceFiles = makeInvoiceFiles(expoFileAdapter);
export { makeInvoiceFiles, type FileAdapter, type FileStore, type InvoiceFiles } from './files';
export { assertAppPath, FILE_ROOTS, INVOICES_DIR, invoicePdfPath, invoiceShareName } from './paths';
