/** Writes a CSV to the cache and opens the share sheet (S-16a). Jest never loads this file. */
import { Directory, File, Paths } from 'expo-file-system';

import { shareFile } from '@/share/native';

export async function shareCsv(fileName: string, text: string, dialogTitle: string): Promise<void> {
  const dir = new Directory(Paths.cache, 'export');
  dir.create({ idempotent: true, intermediates: true });
  const file = new File(dir, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  const shown = await shareFile(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle });
  if (!shown) throw new Error('Sharing is not available');
}
