/**
 * S-13 invoice PDF as HTML for expo-print (US Letter, portrait) — layout of design/html/12-s-13-invoice-pdf-letter.html:
 * your business top left, INVOICE + number / dates / period top right, Bill to, the lines table (Services, Travel,
 * Expenses with subtotals, italic remark under a line), totals, Explanation of charges, Payment instructions, note,
 * "Generated with Terpbook". Black and white; system fonts (the print WebView has no app fonts); tabular figures.
 * Never a consumer name: the document only carries what `InvoiceDoc` holds.
 */
import { formatLongDate } from '@/domain/time';
import { formatUsd } from '@/domain/money';
import type { InvoiceDoc } from '@/features/invoices/document';
import type { LineGroupView } from '@/features/invoices/model';
import { t } from '@/i18n';

import { html, multiline, SafeHtml } from './html';

export const INVOICE_PDF_CSS = `
@page { size: letter portrait; margin: 0.5in 0.55in 0.45in; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; font-size: 8.5pt; line-height: 1.35;
  color: #161616; font-variant-numeric: tabular-nums; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.muted { color: #5a5a5a; }
.hd { display: flex; justify-content: space-between; gap: 18pt; align-items: flex-start; }
.me, .billto { color: #5a5a5a; }
.me b { display: block; font-size: 13pt; line-height: 17pt; color: #161616; }
.billto b { color: #161616; }
.billto { margin-top: 12pt; }
.inv { text-align: right; flex: none; }
.inv .word { font-size: 22pt; line-height: 26pt; font-weight: 700; letter-spacing: .08em; }
.inv table { margin: 6pt 0 0 auto; border-collapse: collapse; }
.inv td { padding: 0 0 1pt 12pt; text-align: right; border: 0; }
.inv td.k { color: #5a5a5a; }
.inv td.v { font-weight: 600; }
.cap { font-size: 7.5pt; letter-spacing: .1em; font-weight: 700; color: #5a5a5a; text-transform: uppercase; margin-bottom: 3pt; }
table.lines { width: 100%; border-collapse: collapse; margin-top: 14pt; }
table.lines th { text-align: left; font-size: 7.5pt; letter-spacing: .06em; text-transform: uppercase; color: #5a5a5a;
  border-bottom: 1px solid #161616; padding: 4pt; font-weight: 600; }
table.lines td { padding: 3pt 4pt; border-bottom: 1px solid #d6d6d6; vertical-align: top; }
table.lines .n { text-align: right; white-space: nowrap; }
table.lines tr.pre td { border-bottom: 0; }
table.lines tr.note td { padding-top: 0; font-style: italic; color: #5a5a5a; }
table.lines tr.sub td { font-weight: 600; border-bottom: 0; }
table.lines td.sec { font-weight: 700; font-size: 7.5pt; letter-spacing: .06em; text-transform: uppercase; padding-top: 8pt; border-bottom: 0; }
tr { page-break-inside: avoid; break-inside: avoid; }
.bottom { display: flex; gap: 20pt; margin-top: 14pt; align-items: flex-start; page-break-inside: avoid; break-inside: avoid; }
.bottom .left { flex: 1.3; }
.bottom .right { flex: 1; display: flex; flex-direction: column; gap: 9pt; }
.expl p { margin: 0 0 3pt; }
table.totals { width: 100%; border-collapse: collapse; }
table.totals td { padding: 2pt 0; }
table.totals td.n { text-align: right; }
table.totals tr.big td { font-size: 12pt; font-weight: 700; border-top: 1.5px solid #161616; padding-top: 5pt; }
.ft { margin-top: 18pt; text-align: center; font-size: 7.5pt; color: #5a5a5a; }
`;

function fromBlock(d: InvoiceDoc): SafeHtml {
  const f = d.from;
  const name = f.yourName.trim() || f.businessName.trim();
  const second = f.yourName.trim() && f.businessName.trim() ? f.businessName.trim() : '';
  const contact = [f.email.trim(), f.phone.trim()].filter(Boolean).join(' · ');
  const rows = [second, f.credentials.trim(), f.address.trim(), contact, f.ein.trim() ? t('invoices:pdf.ein', { ein: f.ein.trim() }) : '']
    .filter(Boolean)
    .map((r) => html`${multiline(r)}<br>`);
  return html`<div class="me"><b>${name}</b>${rows}</div>`;
}

function billToBlock(d: InvoiceDoc): SafeHtml {
  const b = d.billTo;
  const rows = [b.contact, b.address, b.email].filter((x): x is string => !!x && x.trim() !== '').map((r) => html`<br>${multiline(r.trim())}`);
  return html`<div class="billto"><div class="cap">${t('invoices:pdf.billTo')}</div><b>${b.name}</b>${rows}</div>`;
}

function invBlock(d: InvoiceDoc): SafeHtml {
  const row = (k: string, v: string) => html`<tr><td class="k">${k}</td><td class="v">${v}</td></tr>`;
  return html`<div class="inv"><div class="word">${t('invoices:pdf.invoice')}</div><table>
${row(t('invoices:pdf.number'), d.number)}${row(t('invoices:pdf.issueDate'), formatLongDate(d.issuedOn))}${row(t('invoices:pdf.dueDate'), formatLongDate(d.dueOn))}${row(t('invoices:pdf.period'), d.periodLabel)}
</table></div>`;
}

function groupRows(g: LineGroupView): SafeHtml {
  const rows = g.lines.map((l) => {
    const remark = l.pdfRemark;
    const cls = remark ? 'pre' : '';
    let main: SafeHtml;
    if (g.group === 'service') {
      main = html`<tr class="${cls}"><td>${l.title}</td><td>${l.jobNo ?? ''}</td><td>${l.pdfType}</td><td>${l.pdfTime}</td><td class="n">${l.pdfQty}</td><td class="n">${l.pdfRate}</td><td class="n">${formatUsd(l.amountCents)}</td></tr>`;
    } else if (g.group === 'travel') {
      main = html`<tr class="${cls}"><td>${l.title}</td><td>${l.jobNo ?? ''}</td><td colspan="2">${l.pdfType}</td><td class="n">${l.pdfQty}</td><td class="n">${l.pdfRate}</td><td class="n">${formatUsd(l.amountCents)}</td></tr>`;
    } else {
      main = html`<tr class="${cls}"><td>${l.title}</td><td>${l.jobNo ?? ''}</td><td colspan="4">${l.pdfType}</td><td class="n">${formatUsd(l.amountCents)}</td></tr>`;
    }
    return remark ? html`${main}<tr class="note"><td></td><td colspan="6">${remark}</td></tr>` : main;
  });
  return html`<tr><td colspan="7" class="sec">${g.label}</td></tr>${rows}<tr class="sub"><td colspan="6">${t('invoices:pdf.subtotal', { group: g.label })}</td><td class="n">${formatUsd(g.totalCents)}</td></tr>`;
}

function linesTable(d: InvoiceDoc): SafeHtml {
  const c = (k: 'date' | 'jobNo' | 'type' | 'time' | 'hours' | 'rate' | 'amount') => t(`invoices:pdf.col.${k}`);
  const body = d.groups.length ? d.groups.map(groupRows) : html`<tr><td colspan="7">${t('invoices:pdf.noLines')}</td></tr>`;
  return html`<table class="lines"><thead><tr><th>${c('date')}</th><th>${c('jobNo')}</th><th>${c('type')}</th><th>${c('time')}</th><th class="n">${c('hours')}</th><th class="n">${c('rate')}</th><th class="n">${c('amount')}</th></tr></thead><tbody>${body}</tbody></table>`;
}

function bottom(d: InvoiceDoc): SafeHtml {
  const expl = d.explanation
    ? html`<div class="expl"><div class="cap">${t('invoices:pdf.explanation')}</div>${d.explanation.map((s) => html`<p>${s}</p>`)}</div>`
    : '';
  const totals = html`<table class="totals"><tr><td>${t('invoices:pdf.total')}</td><td class="n"><b>${formatUsd(d.totalCents)}</b></td></tr><tr><td>${t('invoices:pdf.paymentsReceived')}</td><td class="n">${formatUsd(d.paidCents)}</td></tr><tr class="big"><td>${t('invoices:pdf.balanceDue')}</td><td class="n">${formatUsd(d.balanceCents)}</td></tr></table>`;
  const pay = d.paymentInstructions
    ? html`<div><div class="cap">${t('invoices:pdf.paymentInstructions')}</div>${multiline(d.paymentInstructions)}</div>`
    : '';
  const footer = d.footer ? html`<div>${multiline(d.footer)}</div>` : '';
  const note = d.note ? html`<div><div class="cap">${t('invoices:pdf.note')}</div>${multiline(d.note)}</div>` : '';
  return html`<div class="bottom"><div class="left">${expl}</div><div class="right">${totals}${pay}${footer}${note}</div></div>`;
}

/** Full HTML document of one invoice. */
export function invoiceHtml(d: InvoiceDoc): string {
  return html`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${d.fileName}</title><style>${new SafeHtml(INVOICE_PDF_CSS)}</style></head><body>
<div class="hd"><div>${fromBlock(d)}${billToBlock(d)}</div>${invBlock(d)}</div>
${linesTable(d)}
${bottom(d)}
<div class="ft">${t('invoices:pdf.footer')}</div>
</body></html>`.value;
}
