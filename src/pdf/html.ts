/**
 * Safe HTML for the PDFs (pattern from A008 src/pdf/shell.ts): `html\`<p>${value}</p>\`` escapes every value; nest
 * trusted fragments (other `html` results) freely. No logging of HTML anywhere (invoice data).
 */
export class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

export function escapeHtml(value: unknown): string {
  if (value == null) return '';
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export type HtmlValue = SafeHtml | string | number | boolean | null | undefined | readonly HtmlValue[];

function render(v: HtmlValue): string {
  if (v instanceof SafeHtml) return v.value;
  if (Array.isArray(v)) return v.map(render).join('');
  if (v === false || v === true) return '';
  return escapeHtml(v);
}

export function html(strings: TemplateStringsArray, ...values: HtmlValue[]): SafeHtml {
  let out = strings[0];
  values.forEach((v, i) => {
    out += render(v) + strings[i + 1];
  });
  return new SafeHtml(out);
}

/** Text with its line breaks kept. */
export function multiline(text: string | null | undefined): SafeHtml {
  return new SafeHtml(escapeHtml(text ?? '').replace(/\r?\n/g, '<br>'));
}
