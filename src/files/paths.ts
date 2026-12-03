/**
 * Where the app keeps its files, as paths RELATIVE to the document directory (the database stores these; an iOS
 * reinstall / restore moves the container, so absolute URIs would break). Only invoice PDFs in 1.0:
 * `invoices/{number}.pdf` (product.md §7). Pure helpers (no Expo import) so they are unit-tested.
 */

export const INVOICES_DIR = 'invoices';
export const FILE_ROOTS = [INVOICES_DIR] as const;

/** Safe file-name part: letters, digits, "-", "_", "."; anything else becomes "_". */
const safe = (s: string) => s.replace(/[^\w.-]/g, '_').replace(/^\.+/, '_');

/** `invoices/LKS-101-R1.pdf` for the display number (with revision). */
export function invoicePdfPath(displayNumber: string): string {
  const name = safe(displayNumber.trim());
  if (!name) throw new Error('Invoice number required for a PDF');
  return `${INVOICES_DIR}/${name}.pdf`;
}

/** Share sheet / attachment name (S-13): "Invoice LKS-101 - Alex Rivera.pdf". Never a consumer name. */
export function invoiceShareName(displayNumber: string, yourName: string): string {
  const who = yourName.replace(/[\\/:*?"<>|]/g, '').trim();
  return who ? `Invoice ${displayNumber} - ${who}.pdf` : `Invoice ${displayNumber}.pdf`;
}

/**
 * A safe relative path under one of FILE_ROOTS: no absolute path, no "..", no backslash, no empty segment.
 * Throws otherwise — a bad path must never delete or overwrite something else.
 */
export function assertAppPath(path: string): string {
  const parts = path.split('/');
  if (
    !path ||
    path.startsWith('/') ||
    path.includes('\\') ||
    path.includes(':') ||
    parts.some((p) => p === '' || p === '.' || p === '..') ||
    !(FILE_ROOTS as readonly string[]).includes(parts[0])
  ) {
    throw new Error('Invalid app file path');
  }
  return path;
}
