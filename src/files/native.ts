/**
 * The phone's FileAdapter: expo-file-system (document directory). Kept tiny; Jest mocks `expo-file-system`
 * (see __tests__/native.test.ts) or uses a fake adapter with `makeInvoiceFiles`.
 */
import { Directory, File, Paths } from 'expo-file-system';

import type { FileAdapter } from './files';

const fileAt = (path: string) => new File(Paths.document, path);

function ensureParent(path: string) {
  const parts = path.split('/');
  parts.pop();
  if (parts.length) new Directory(Paths.document, ...parts).create({ idempotent: true, intermediates: true });
}

export const expoFileAdapter: FileAdapter = {
  move(sourceUri, dest) {
    ensureParent(dest);
    const target = fileAt(dest);
    if (target.exists) target.delete();
    new File(sourceUri).move(target);
  },
  deleteFile(path) {
    try {
      const f = fileAt(path);
      if (f.exists) f.delete();
    } catch {
      // Already gone.
    }
  },
  deleteDir(path) {
    try {
      const d = new Directory(Paths.document, path);
      if (d.exists) d.delete();
    } catch {
      // Already gone.
    }
  },
  exists(path) {
    try {
      return fileAt(path).exists;
    } catch {
      return false;
    }
  },
  uri: (path) => fileAt(path).uri,
};
