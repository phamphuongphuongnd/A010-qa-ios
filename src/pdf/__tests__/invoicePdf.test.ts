import { updateAgency } from '@/db/repos/agencies';
import { getSettings, updateSettings } from '@/db/repos/settings';
import { businessReady, invoiceDoc } from '@/features/invoices/document';
import { invoicesOf, sampleDeps, TODAY } from '@/features/testing/sampleDb';
import { finalizeInvoice, updateInvoiceText } from '@/services/invoicing';

import { escapeHtml, html } from '../html';
import { invoiceHtml } from '../invoiceHtml';
import { makeInvoicePdfActions, type PdfPort } from '../invoicePdf';

function lakesideDoc() {
  const d = sampleDeps();
  const id = invoicesOf(d.db, 'Lakeside')[1].id;
  updateAgency(d.db, invoicesOf(d.db, 'Lakeside')[1].agencyId, {
    contactName: 'Accounts Payable',
    billingAddress: '88 Harbor Way, Suite 300, Portland, OR 97209',
  });
  const s = getSettings(d.db);
  updateSettings(d.db, {
    business: {
      ...s.business,
      address: '1420 Alder St, Portland, OR 97205',
      paymentInstructions: 'Direct deposit preferred.',
      invoiceFooter: 'Thank you for your business.',
    } as typeof s.business,
  });
  updateInvoiceText(d, id, { note: 'Please reference job numbers when paying.' });
  finalizeInvoice(d, id);
  return { d, id, doc: invoiceDoc(d.db, id, TODAY)! };
}

describe('html helper', () => {
  it('escapes values', () => {
    expect(escapeHtml('<b>"A&B"</b>')).toBe('&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;');
    expect(html`<p>${'<script>'}</p>`.value).toBe('<p>&lt;script&gt;</p>');
  });
});

describe('S-13 invoice PDF (§S-13 layout)', () => {
  it('builds the document for LKS-101 (issue today, due Net 30, file name)', () => {
    const { doc } = lakesideDoc();
    expect(doc).toMatchObject({
      number: 'LKS-101',
      issuedOn: TODAY,
      dueOn: '2027-01-01',
      periodLabel: 'Nov 16–29, 2026',
      totalCents: 97800,
      paidCents: 0,
      balanceCents: 97800,
      fileName: 'Invoice LKS-101 - Alex Rivera.pdf',
      jobsCount: 7,
    });
    expect(businessReady(doc.from)).toBe(true);
    expect(businessReady({ ...doc.from, address: ' ' })).toBe(false);
  });

  it('prints header, bill to, table with subtotals, totals, explanation, instructions, note and footer', () => {
    const { doc } = lakesideDoc();
    const out = invoiceHtml(doc);
    for (const s of [
      'Alex Rivera',
      'Rivera Interpreting LLC',
      'NIC, RID #00000',
      '1420 Alder St, Portland, OR 97205',
      'INVOICE',
      'LKS-101',
      'Dec 2, 2026',
      'Jan 1, 2027',
      'Nov 16–29, 2026',
      'Bill to',
      'Lakeside Interpreting',
      'Accounts Payable',
      '88 Harbor Way, Suite 300, Portland, OR 97209',
      'Time (booked / actual)',
      '9:00–10:00 AM / 9:00–10:10 AM',
      'Minimum applied (2-hour minimum).',
      '10:00 AM–12:00 PM / same',
      'Late cancellation, 18 h notice — 100%.',
      'Services subtotal',
      '$945.00',
      'Mileage 34 mi round trip, first 20 unpaid',
      'Travel subtotal',
      '$21.00',
      'Parking (reimbursable)',
      'Expenses subtotal',
      'Explanation of charges',
      'Nov 17 — worked 1 h 10 min; Lakeside bills a 2-hour minimum.',
      'Balance due',
      '$978.00',
      'Payment instructions',
      'Direct deposit preferred.',
      'Thank you for your business.',
      'Please reference job numbers when paying.',
      'Generated with Terpbook',
    ]) {
      expect(out).toContain(s);
    }
    expect(out).toContain('@page { size: letter portrait');
  });

  it('leaves the explanation out when "Include on PDF" is off', () => {
    const { d, id } = lakesideDoc();
    updateInvoiceText(d, id, { includeExplanation: false });
    expect(invoiceHtml(invoiceDoc(d.db, id, TODAY)!)).not.toContain('Explanation of charges');
  });

  it('has no doc for a Draft never finalized or a portal period', () => {
    const d = sampleDeps();
    expect(invoiceDoc(d.db, invoicesOf(d.db, 'Lakeside')[1].id, TODAY)).toBeNull();
    expect(invoiceDoc(d.db, invoicesOf(d.db, 'Bridge')[1].id, TODAY)).toBeNull();
  });

  it('sent LKS-100: issue/due from the invoice, payments received and balance', () => {
    const d = sampleDeps();
    const doc = invoiceDoc(d.db, invoicesOf(d.db, 'Lakeside')[0].id, TODAY)!;
    expect(doc).toMatchObject({ number: 'LKS-100', issuedOn: '2026-11-16', dueOn: '2026-12-16', paidCents: 72750, balanceCents: 12000 });
  });
});

describe('S-13 share / email', () => {
  function fakePort(mail: boolean) {
    const calls: string[] = [];
    let composed: Parameters<PdfPort['compose']>[0] | null = null;
    const port: PdfPort = {
      print: async () => ({ uri: 'file:///cache/print.pdf', pages: 1 }),
      save: (_u, n) => `invoices/${n}.pdf`,
      copyForShare: async (p, name) => {
        calls.push(`copy ${p} → ${name}`);
        return `file:///cache/share/${name}`;
      },
      share: async (uri) => {
        calls.push(`share ${uri}`);
      },
      mailAvailable: async () => mail,
      compose: async (o) => {
        composed = o;
      },
    };
    return { port, calls, composed: () => composed };
  }

  it('makes the file, shares under the friendly name, mails to the billing email', async () => {
    const { doc } = lakesideDoc();
    const f = fakePort(true);
    const a = makeInvoicePdfActions(f.port);
    expect(await a.make(doc)).toEqual({ path: 'invoices/LKS-101.pdf', pages: 1 });
    await a.share(doc, 'invoices/LKS-101.pdf');
    expect(f.calls).toEqual(['copy invoices/LKS-101.pdf → Invoice LKS-101 - Alex Rivera.pdf', 'share file:///cache/share/Invoice LKS-101 - Alex Rivera.pdf']);
    expect(await a.email(doc, 'invoices/LKS-101.pdf')).toBe('mail');
    expect(f.composed()).toMatchObject({
      recipients: [doc.billTo.email],
      subject: 'Invoice LKS-101 — Alex Rivera — Nov 16–29, 2026',
      attachments: ['file:///cache/share/Invoice LKS-101 - Alex Rivera.pdf'],
    });
  });

  it('no billing email → empty recipients; no mail app → share sheet', async () => {
    const { doc } = lakesideDoc();
    const f = fakePort(true);
    await makeInvoicePdfActions(f.port).email({ ...doc, billTo: { ...doc.billTo, email: null } }, 'invoices/LKS-101.pdf');
    expect(f.composed()!.recipients).toEqual([]);
    const g = fakePort(false);
    expect(await makeInvoicePdfActions(g.port).email(doc, 'invoices/LKS-101.pdf')).toBe('shared');
    expect(g.calls.at(-1)).toMatch(/^share /);
  });
});
