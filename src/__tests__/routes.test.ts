import { AGENCY_SECTIONS, parseId, parseSection, routes } from '../routes';

describe('routes', () => {
  it('builds tab paths, ids and optional query values', () => {
    expect(routes.today()).toBe('/');
    expect(routes.jobs()).toBe('/jobs');
    expect(routes.jobs({ segment: 'upcoming', agencyId: 2 })).toBe('/jobs?segment=upcoming&agencyId=2');
    expect(routes.jobNew({ agencyId: 3, done: true })).toBe('/jobs/new?agencyId=3&done=1');
    expect(routes.jobDuplicate(7)).toBe('/jobs/new?from=7');
    expect(routes.jobOutcome(7, 'no_show')).toBe('/jobs/7/outcome?outcome=no_show');
    expect(routes.jobExpense(7)).toBe('/jobs/7/expense');
    expect(routes.jobExpense(7, 4)).toBe('/jobs/7/expense?expenseId=4');
    expect(routes.agencyNew({ firstRun: true })).toBe('/agencies/new?firstRun=1');
    expect(routes.agencySection('new', 'cancellations')).toBe('/agencies/new/cancellations');
    expect(routes.invoice(5)).toBe('/invoices/5');
    expect(routes.payment(5)).toBe('/invoices/5/payment');
    expect(routes.business({ returnToInvoice: 5 })).toBe('/settings/business?invoiceId=5');
  });

  it('parses row ids and rate profile sections from params', () => {
    expect(parseId('12')).toBe(12);
    expect(parseId(['5', '6'])).toBe(5);
    expect(parseId('new')).toBeNull();
    expect(parseId('0')).toBeNull();
    expect(parseId('1e3')).toBeNull();
    expect(parseId(undefined)).toBeNull();
    for (const s of AGENCY_SECTIONS) expect(parseSection(s)).toBe(s);
    expect(parseSection('billing')).toBeNull();
  });
});
