import { agencyId, invoicesOf, sampleDeps, TODAY } from '@/features/testing/sampleDb';
import { listInvoiceLines, setLineNote } from '@/db/repos/invoices';
import type { ServiceDeps } from '@/services/ports';
import { closeAsShortPaid, finalizeInvoice, markInvoiceSent, recordPayment, reopenInvoice } from '@/services/invoicing';

import { agencyShortName, isWholeMonth, periodLong, periodShort } from '../format';
import { invoiceDetail, invoiceEntries, invoiceList, invoiceTitle, portalSummary, receivedBeforeIssued, SLICE_ROWS } from '../model';
import { firstLines } from '../hooks';

let deps: ServiceDeps;
beforeAll(() => {
  deps = sampleDeps();
});

describe('format', () => {
  it('labels periods like the mockup', () => {
    expect(periodShort('2026-11-16', '2026-11-29')).toBe('Nov 16–29');
    expect(periodShort('2026-11-30', '2026-12-13')).toBe('Nov 30–Dec 13');
    expect(periodShort('2026-10-01', '2026-10-31')).toBe('Oct 2026');
    expect(periodShort('2026-12-28', '2027-01-10')).toBe('Dec 28, 2026–Jan 10, 2027');
    expect(periodLong('2026-10-01', '2026-10-31')).toBe('October 2026');
    expect(periodLong('2026-11-16', '2026-11-29')).toBe('Nov 16–29, 2026');
    expect(isWholeMonth('2026-02-01', '2026-02-28')).toBe(true);
    expect(isWholeMonth('2026-11-16', '2026-11-30')).toBe(false);
    expect(agencyShortName('Lakeside Interpreting')).toBe('Lakeside');
  });
});

describe('S-11 invoice list (sample, Dec 2)', () => {
  it('shows the summary strip and the Open segment grouped by agency (mockup 09)', () => {
    const m = invoiceList(deps.db, 'open', TODAY);
    expect(m.hasAny).toBe(true);
    expect(m.outstandingCents).toBe(105600);
    expect(m.overdueCents).toBe(63750);
    expect(m.groups.map((g) => [g.agency.name, g.agency.isPortal])).toEqual([
      ['Lakeside Interpreting', false],
      ['Metro Legal Language Services', false],
      ['Bridge Access Network', true],
    ]);
    const rows = m.groups.map((g) => g.items.map((i) => [i.title, i.amountCents, i.status, i.note]));
    expect(rows).toEqual([
      [
        ['Draft · Nov 16–29', 97800, 'ready_to_send', '7 jobs'],
        ['LKS-100 · Nov 2–15', 84750, 'partially_paid', '$120.00 outstanding'],
      ],
      [
        ['MLLS-6 · Oct 2026', 63750, 'overdue', '16 days overdue'],
        ['Draft · Nov 2026', 107642, 'ready_to_send', '4 jobs'],
        ['Draft · Dec 2026', 19957, 'draft', 'Period ends Dec 31'],
      ],
      [['Nov 16–30', 29850, 'submitted', 'Due Dec 31']],
    ]);
    expect(m.groups[1].items[0].noteTone).toBe('alert');
  });

  it('filters Sent / Paid / All', () => {
    const titles = (seg: 'sent' | 'paid' | 'all') => invoiceList(deps.db, seg, TODAY).groups.flatMap((g) => g.items.map((i) => i.title));
    expect(titles('sent')).toEqual(['LKS-100 · Nov 2–15', 'MLLS-6 · Oct 2026', 'Nov 16–30']);
    expect(titles('paid')).toEqual(['Nov 1–15']);
    expect(titles('all')).toHaveLength(7);
    expect(invoiceList(deps.db, 'paid', TODAY).groups[0].items[0].note).toBe('Paid Nov 30');
  });
});

describe('S-12 invoice detail', () => {
  it('Lakeside draft Nov 16–29: lines, groups, tags, explanation, next number ($978.00 ready to send)', () => {
    const draft = invoicesOf(deps.db, 'Lakeside')[1];
    const m = invoiceDetail(deps.db, draft.id, TODAY)!;
    expect(m).toMatchObject({
      status: 'ready_to_send',
      number: null,
      nextNumber: 'LKS-101',
      label: 'Draft',
      periodLabel: 'Nov 16–29, 2026',
      jobsCount: 7,
      totalCents: 97800,
      editable: true,
      periodOpen: false,
      canReopen: false,
      canRecordPayment: false,
    });
    expect(m.groups.map((g) => [g.label, g.totalCents, g.lines.length])).toEqual([
      ['Services', 94500, 7],
      ['Travel', 2100, 3],
      ['Expenses', 1200, 1],
    ]);
    const first = m.groups[0].lines[0];
    expect([first.title, first.kind, first.detail, first.tags.map((x) => x.label)]).toEqual(['Nov 17', 'Medical', '2.0 h × $60.00', ['Minimum applied']]);
    expect(first.pdfTime).toBe('9:00–10:00 AM / 9:00–10:10 AM');
    expect(first.pdfRemark).toBe('Minimum applied (2-hour minimum).');
    const team = m.groups[0].lines[1];
    expect([team.kind, team.detail]).toEqual(['Legal · Team', '3.5 h × $50.00']);
    const tags = m.groups[0].lines.map((l) => l.tags.map((x) => x.label).join(', '));
    expect(tags).toEqual([
      'Minimum applied',
      '',
      'Weekend',
      'No-show, Minimum applied',
      'After-hours, Minimum applied',
      'Late cancel 100%',
      'Holiday, Minimum applied',
    ]);
    const remarks = m.groups[0].lines.map((l) => l.pdfRemark);
    expect(remarks[3]).toBe('No-show, 100% of booked hours; minimum applied.');
    expect(remarks[4]).toBe('After-hours +$10.00/h; minimum applied.');
    expect(remarks[5]).toBe('Late cancellation, 18 h notice — 100%.');
    expect(remarks[6]).toBe('Holiday (Thanksgiving Day) +$10.00/h; minimum applied.');
    const miles = m.groups[1].lines[0];
    expect([miles.title, miles.kind, miles.detail, miles.pdfType, miles.pdfQty, miles.pdfRate]).toEqual([
      'Nov 18',
      'Mileage',
      '14 mi × $0.70',
      'Mileage 34 mi round trip, first 20 unpaid',
      '14 mi',
      '$0.70',
    ]);
    expect([m.groups[2].lines[0].kind, m.groups[2].lines[0].pdfType]).toEqual(['Parking', 'Parking (reimbursable)']);
    expect(m.explanation.edited).toBe(false);
    expect(m.explanation.lines[0]).toBe('Nov 17 — worked 1 h 10 min; Lakeside bills a 2-hour minimum.');
    expect(m.explanation.lines).toContain('Nov 25 — cancelled with 18 h notice; under 24 h is billed at 100% of booked hours.');
  });

  it('MLLS-6 is overdue 16 days, no payments', () => {
    const m = invoiceDetail(deps.db, invoicesOf(deps.db, 'Metro')[0].id, TODAY)!;
    expect(m).toMatchObject({ status: 'overdue', number: 'MLLS-6', overdueDays: 16, outstandingCents: 63750, dueOn: '2026-11-16', netDays: 15 });
    expect(m).toMatchObject({ canRecordPayment: true, canCloseShort: false, canReopen: true, sent: true, editable: false });
    expect(m.payments).toEqual([]);
    expect(m.cuts).toEqual([]);
  });

  it('LKS-100 short $120.00: Possible cuts lists the Nov 9 No-show first', () => {
    const m = invoiceDetail(deps.db, invoicesOf(deps.db, 'Lakeside')[0].id, TODAY)!;
    expect(m).toMatchObject({ status: 'partially_paid', paidCents: 72750, outstandingCents: 12000, shortfallCents: 12000, canCloseShort: true });
    expect(m.payments).toEqual([expect.objectContaining({ date: 'Sat, Nov 28', method: 'Direct deposit', amountCents: 72750 })]);
    expect(m.cuts.map((c) => [c.title, c.amountCents, c.labels])).toEqual([
      ['Nov 9 · Medical · No-show', 12000, ['Matches the shortfall', 'Often disputed']],
      ['Nov 3 · Medical', 12000, ['Matches the shortfall']],
    ]);
  });

  it('Bridge portal period: summary for the portal', () => {
    const recon = invoicesOf(deps.db, 'Bridge')[1];
    const m = invoiceDetail(deps.db, recon.id, TODAY)!;
    expect(m).toMatchObject({ recon: true, status: 'submitted', totalCents: 29850, jobsCount: 4, serviceMinutes: 390, submittedOn: '2026-12-01' });
    expect(invoiceTitle(recon)).toBe('Nov 16–30');
    const text = portalSummary(m);
    expect(text.split('\n')[0]).toBe('Bridge Access Network — Nov 16–30, 2026');
    expect(text).toContain('Nov 16 · Educational · 1.5 h · $67.50');
    expect(text.split('\n').at(-1)).toBe('Total: 4 jobs · 6.5 h · $298.50');
  });
});

describe('S-12 flow on the model (services)', () => {
  it('finalize → number, line note on the PDF remark, mark sent, payment, reopen → -R1', () => {
    const d = sampleDeps();
    const draft = invoicesOf(d.db, 'Lakeside')[1];
    const line = listInvoiceLines(d.db, draft.id)[0];
    setLineNote(d.db, line.id, 'Interpreter waited 10 min.');
    expect(finalizeInvoice(d, draft.id)).toBe('LKS-101');
    let m = invoiceDetail(d.db, draft.id, TODAY)!;
    expect(m.lines[0].pdfRemark).toBe('Minimum applied (2-hour minimum). Interpreter waited 10 min.');
    expect(m).toMatchObject({ status: 'ready_to_send', number: 'LKS-101', editable: false, canReopen: true });
    markInvoiceSent(d, draft.id);
    m = invoiceDetail(d.db, draft.id, TODAY)!;
    expect(m).toMatchObject({ status: 'sent', issuedOn: TODAY, dueOn: '2027-01-01' });
    recordPayment(d, draft.id, { amountCents: 90000, method: 'check' });
    reopenInvoice(d, draft.id);
    m = invoiceDetail(d.db, draft.id, TODAY)!;
    expect(m).toMatchObject({ number: 'LKS-101-R1', status: 'ready_to_send', paidCents: 90000, editable: true });
    expect(agencyId(d.db, 'Lakeside')).toBeGreaterThan(0);
  });

  it('close as short-paid → Closed short, outstanding 0, cuts still shown', () => {
    const d = sampleDeps();
    const lks100 = invoicesOf(d.db, 'Lakeside')[0];
    closeAsShortPaid(d, lks100.id);
    const m = invoiceDetail(d.db, lks100.id, TODAY)!;
    expect(m).toMatchObject({ status: 'closed_short', outstandingCents: 0, closedShortCents: 12000, canReopen: false, canCloseShort: false });
    expect(m.cuts).toHaveLength(2);
    expect(invoiceList(d.db, 'paid', TODAY).groups[0].items[0]).toMatchObject({ status: 'closed_short', note: '$120.00 short-paid' });
  });
});

describe('invoiceEntries (S-11 virtualised list)', () => {
  const item = (id: number) => ({ id, recon: false, title: `T-${id}`, amountCents: id, status: 'sent' as const, note: '' });
  const group = (id: number, n: number) => ({
    agency: { id, name: `A${id}`, color: 'blue', isPortal: false },
    items: Array.from({ length: n }, (_, i) => item(id * 100 + i)),
  });

  it('slices each agency into SLICE_ROWS rows, header on the first slice, bottom edge on the last', () => {
    const e = invoiceEntries({ hasAny: true, outstandingCents: 5, overdueCents: 0, groups: [group(1, SLICE_ROWS * 2 + 3), group(2, 1)] });
    expect(e.map((x) => x.kind)).toEqual(['strip', 'slice', 'slice', 'slice', 'slice']);
    const slices = e.filter((x) => x.kind === 'slice');
    expect(slices.map((x) => [x.group.agency.id, x.items.length, x.first, x.last])).toEqual([
      [1, SLICE_ROWS, true, false],
      [1, SLICE_ROWS, false, false],
      [1, 3, false, true],
      [2, 1, true, true],
    ]);
    // Every invoice once, in order.
    expect(slices.flatMap((x) => x.items.map((i) => i.id))).toEqual([...group(1, SLICE_ROWS * 2 + 3).items, ...group(2, 1).items].map((i) => i.id));
    expect(new Set(e.map((x) => x.key)).size).toBe(e.length);
  });

  it('no strip without an outstanding amount; the segment-empty line when no group', () => {
    expect(invoiceEntries({ hasAny: true, outstandingCents: 0, overdueCents: 0, groups: [] }).map((x) => x.kind)).toEqual(['segmentEmpty']);
  });
});

describe('firstLines (progressive invoice lines)', () => {
  const g = (group: string, n: number) => ({ group, lines: Array.from({ length: n }, (_, i) => `${group}${i}`) });
  it('keeps the first lines across groups and drops groups past the cut', () => {
    const groups = [g('s', 5), g('t', 4), g('e', 3)];
    expect(firstLines(groups, 7).map((x) => x.lines)).toEqual([['s0', 's1', 's2', 's3', 's4'], ['t0', 't1']]);
    expect(firstLines(groups, 5).map((x) => x.group)).toEqual(['s']);
    expect(firstLines(groups, 99)).toEqual(groups);
    expect(firstLines(groups, 99)[0]).toBe(groups[0]);
  });
});

describe('B-03 payment dated before the invoice was issued', () => {
  it('flags only a date strictly before the issue date; no issue date → never', () => {
    expect(receivedBeforeIssued('2026-11-10', '2026-11-16')).toBe(true);
    expect(receivedBeforeIssued('2026-11-16', '2026-11-16')).toBe(false);
    expect(receivedBeforeIssued('2026-12-01', '2026-11-16')).toBe(false);
    expect(receivedBeforeIssued('2026-11-10', null)).toBe(false);
  });
});
