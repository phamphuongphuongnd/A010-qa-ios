import { sampleDeps, TODAY } from '@/features/testing/sampleDb';

import { buildCsv, csvFileName, exportYears, JOB_COLUMNS } from '../csvData';

const { db } = sampleDeps();
const parse = (text: string) =>
  text
    .replace(/^﻿/, '')
    .trim()
    .split('\r\n')
    .map((l) => l.split(','));

it('jobs CSV: 22 columns, 1099 + W-2, L1 and L2 numbers', () => {
  const rows = parse(buildCsv(db, 'jobs', 2026, TODAY));
  expect(rows[0]).toEqual([...JOB_COLUMNS]);
  expect(JOB_COLUMNS).toHaveLength(22);
  const col = (r: string[], c: (typeof JOB_COLUMNS)[number]) => r[JOB_COLUMNS.indexOf(c)];
  const l1 = rows.find((r) => r[6] === '2026-11-17T09:00')!;
  expect([col(l1, 'agency_or_employer'), col(l1, 'income_type'), col(l1, 'billable_hours'), col(l1, 'hourly_rate'), col(l1, 'total')]).toEqual([
    'Lakeside Interpreting',
    '1099',
    '2.00',
    '60.00',
    '120.00',
  ]);
  const l2 = rows.find((r) => r[6] === '2026-11-18T13:00')!;
  expect([col(l2, 'services'), col(l2, 'mileage_amount'), col(l2, 'reimbursed_expenses'), col(l2, 'total'), col(l2, 'invoice_status')]).toEqual([
    '175.00',
    '9.80',
    '12.00',
    '196.80',
    'Ready to send',
  ]);
  const l3 = rows.find((r) => r[6] === '2026-11-21T10:00')!;
  expect([col(l3, 'services'), col(l3, 'surcharges')]).toEqual(['110.00', '20.00']);
  const w2 = rows.filter((r) => col(r, 'income_type') === 'W-2');
  expect(w2.map((r) => [col(r, 'agency_or_employer'), col(r, 'billable_hours'), col(r, 'total')])).toEqual([
    ['SignLink VRS', '4.00', '128.00'],
    ['SignLink VRS', '4.00', '128.00'],
    ['SignLink VRS', '4.00', '128.00'],
  ]);
  const mlls = rows.find((r) => r[6]?.startsWith('2026-10-07'))!;
  expect([col(mlls, 'invoice_number'), col(mlls, 'invoice_status')]).toEqual(['MLLS-6', 'Overdue']);
  expect(rows.some((r) => r[5] === 'upcoming')).toBe(false);
});

it('payments, expenses & miles, CEUs', () => {
  const pays = parse(buildCsv(db, 'payments', 2026, TODAY));
  expect(pays[0]).toEqual(['date', 'agency', 'invoice_number', 'period_start', 'period_end', 'amount', 'method', 'reference']);
  expect([pays[1][0], pays[1][2], pays[1][5], pays[1][6]]).toEqual(['2026-11-28', 'LKS-100', '727.50', 'Direct deposit']);
  const text = buildCsv(db, 'payments', 2026, TODAY);
  expect(text).toContain('2026-11-30,Bridge Access Network,"Nov 1–15, 2026 (portal)",2026-11-01,2026-11-15,210.00,');
  const exp = parse(buildCsv(db, 'expenses', 2026, TODAY));
  const l2 = exp.filter((r) => r[0] === '2026-11-18' && r[1] === 'Lakeside Interpreting');
  expect(l2.map((r) => [r[3], r[4], r[5], r[6], r[7]])).toEqual([
    ['Mileage', '34', '14', '9.80', 'yes'],
    ['Parking', '', '', '12.00', 'yes'],
  ]);
  const ceus = parse(buildCsv(db, 'ceus', 2026, TODAY));
  expect(ceus.slice(1).map((r) => [r[0], r[1], r[3], r[4]])).toEqual([['2026-10-14', 'Ethics in Medical Settings', '0.6', 'PS']]);
  expect(csvFileName('expenses', 2026)).toBe('terpbook-expenses-miles-2026.csv');
  expect(exportYears(db, TODAY)).toEqual([2026, 2025]);
});
