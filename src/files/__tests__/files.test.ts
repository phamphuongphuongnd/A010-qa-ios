import { makeInvoiceFiles, type FileAdapter } from '../files';
import { assertAppPath, invoicePdfPath, invoiceShareName } from '../paths';

// In-memory document directory behind expo-file-system's File / Directory / Paths.
const mockDisk = new Set<string>();
jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) =>
    parts
      .map((p) => (typeof p === 'string' ? p : (p as { path: string }).path))
      .filter(Boolean)
      .join('/');
  class File {
    path: string;
    constructor(...parts: unknown[]) {
      this.path = join(parts);
    }
    get exists() {
      return mockDisk.has(this.path);
    }
    get uri() {
      return `file:///docs/${this.path}`;
    }
    delete() {
      mockDisk.delete(this.path);
    }
    move(to: File) {
      if (!mockDisk.has(this.path)) throw new Error('missing source');
      mockDisk.delete(this.path);
      mockDisk.add(to.path);
    }
  }
  class Directory {
    path: string;
    constructor(...parts: unknown[]) {
      this.path = join(parts);
    }
    get exists() {
      return [...mockDisk].some((p) => p.startsWith(`${this.path}/`));
    }
    create() {}
    delete() {
      for (const p of [...mockDisk]) if (p.startsWith(`${this.path}/`)) mockDisk.delete(p);
    }
  }
  return { File, Directory, Paths: { document: { path: '' } } };
});

// eslint-disable-next-line import/first
import { expoFileAdapter } from '../native';

describe('invoice PDF paths', () => {
  it('one file per display number, inside invoices/', () => {
    expect(invoicePdfPath('LKS-101')).toBe('invoices/LKS-101.pdf');
    expect(invoicePdfPath('LKS-101-R1')).toBe('invoices/LKS-101-R1.pdf');
    expect(invoicePdfPath('A/B #7')).toBe('invoices/A_B__7.pdf');
    expect(invoicePdfPath('../x')).toBe('invoices/__x.pdf');
    expect(() => invoicePdfPath('  ')).toThrow();
  });

  it('share name carries the number and the user name only', () => {
    expect(invoiceShareName('LKS-101', 'Alex Rivera')).toBe('Invoice LKS-101 - Alex Rivera.pdf');
    expect(invoiceShareName('LKS-101', '')).toBe('Invoice LKS-101.pdf');
    expect(invoiceShareName('LKS-101', 'A/B')).toBe('Invoice LKS-101 - AB.pdf');
  });

  it('refuses paths outside the app folders', () => {
    for (const bad of ['', '/invoices/a.pdf', 'invoices/../db', 'other/a.pdf', 'invoices\\a.pdf', 'file:///x', 'invoices//a.pdf']) {
      expect(() => assertAppPath(bad)).toThrow('Invalid app file path');
    }
    expect(assertAppPath('invoices/LKS-101.pdf')).toBe('invoices/LKS-101.pdf');
  });
});

describe('makeInvoiceFiles', () => {
  function fakeAdapter() {
    const files = new Set<string>();
    const adapter: FileAdapter = {
      move: (src, dest) => {
        files.add(dest);
        files.delete(src);
      },
      deleteFile: (p) => files.delete(p),
      deleteDir: (d) => [...files].forEach((f) => f.startsWith(`${d}/`) && files.delete(f)),
      exists: (p) => files.has(p),
      uri: (p) => `file:///docs/${p}`,
    };
    return { files, adapter };
  }

  it('saves a printed PDF under its number, deletes it, refuses bad paths', () => {
    const { files, adapter } = fakeAdapter();
    const f = makeInvoiceFiles(adapter);
    const p = f.saveInvoicePdf('file:///cache/print-1.pdf', 'LKS-101');
    expect(p).toBe('invoices/LKS-101.pdf');
    expect(f.exists(p)).toBe(true);
    expect(f.uri(p)).toBe('file:///docs/invoices/LKS-101.pdf');
    f.deleteInvoicePdf(p);
    f.deleteInvoicePdf(null);
    expect(files.size).toBe(0);
    expect(() => f.deleteInvoicePdf('../terpbook.db')).toThrow();
    expect(() => f.deleteDir('SQLite')).toThrow();
    f.saveInvoicePdf('file:///cache/print-2.pdf', 'MLLS-7');
    f.deleteDir('invoices');
    expect(files.size).toBe(0);
  });
});

describe('expo-file-system adapter', () => {
  beforeEach(() => mockDisk.clear());

  it('moves the print output into the document directory, replacing an older PDF', () => {
    mockDisk.add('cache/print.pdf');
    mockDisk.add('invoices/LKS-101.pdf');
    const f = makeInvoiceFiles(expoFileAdapter);
    expect(f.saveInvoicePdf('cache/print.pdf', 'LKS-101')).toBe('invoices/LKS-101.pdf');
    expect([...mockDisk]).toEqual(['invoices/LKS-101.pdf']);
    expect(f.exists('invoices/LKS-101.pdf')).toBe(true);
    expect(f.uri('invoices/LKS-101.pdf')).toBe('file:///docs/invoices/LKS-101.pdf');
  });

  it('deletes files and the folder; missing is fine', () => {
    mockDisk.add('invoices/A-1.pdf');
    mockDisk.add('invoices/A-2.pdf');
    expoFileAdapter.deleteFile('invoices/A-1.pdf');
    expoFileAdapter.deleteFile('invoices/none.pdf');
    expect([...mockDisk]).toEqual(['invoices/A-2.pdf']);
    expoFileAdapter.deleteDir('invoices');
    expoFileAdapter.deleteDir('invoices');
    expect(mockDisk.size).toBe(0);
  });
});
