/**
 * CSV text (RFC 4180): comma separated, CRLF line ends, a field is quoted when it holds a comma, quote or line break
 * (quotes doubled), UTF-8 BOM so spreadsheet apps read "–" and "’" right. A cell starting with = + - @ is prefixed
 * with ' so a spreadsheet never runs it as a formula (CSV injection).
 */
export type Cell = string | number | null | undefined;

export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: readonly string[], rows: readonly (readonly Cell[])[]): string {
  return '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
