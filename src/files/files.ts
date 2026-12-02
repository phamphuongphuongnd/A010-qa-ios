/**
 * Invoice PDF files. Platform work goes through a small `FileAdapter` (./native.ts on the phone, a fake in Jest), so the
 * rules here are tested: one file per display number, stay inside `invoices/`, delete with the invoice / all data.
 * Never log file contents.
 */
import { assertAppPath, FILE_ROOTS, invoicePdfPath } from './paths';

/** Platform operations on paths relative to the document directory (the source of `move` is a cache URI). */
export interface FileAdapter {
  /** Moves a temporary file (expo-print output) to `dest`; parent folders created, an existing file replaced. */
  move(sourceUri: string, dest: string): void;
  deleteFile(path: string): void;
  deleteDir(path: string): void;
  exists(path: string): boolean;
  /** file:// URI of a stored path (sharing, mail attachment, preview). */
  uri(path: string): string;
}

/** What the data layer needs to delete files (repos/data.ts `deleteAllData`). */
export interface FileStore {
  deleteFile(path: string): void;
  deleteDir(path: string): void;
}

export interface InvoiceFiles extends FileStore {
  /** Stores the PDF printed for this display number ("LKS-101-R1"); returns the relative path to save on the invoice. */
  saveInvoicePdf(tempUri: string, displayNumber: string): string;
  /** Deletes a stored PDF (missing is fine). */
  deleteInvoicePdf(path: string | null | undefined): void;
  exists(path: string): boolean;
  uri(path: string): string;
}

export function makeInvoiceFiles(adapter: FileAdapter): InvoiceFiles {
  return {
    saveInvoicePdf(tempUri, displayNumber) {
      const dest = invoicePdfPath(displayNumber);
      adapter.move(tempUri, dest);
      return dest;
    },
    deleteInvoicePdf(path) {
      if (path) adapter.deleteFile(assertAppPath(path));
    },
    deleteFile(path) {
      adapter.deleteFile(assertAppPath(path));
    },
    deleteDir(path) {
      if (!(FILE_ROOTS as readonly string[]).includes(path)) throw new Error('Invalid app folder');
      adapter.deleteDir(path);
    },
    exists: (path) => adapter.exists(assertAppPath(path)),
    uri: (path) => adapter.uri(assertAppPath(path)),
  };
}
