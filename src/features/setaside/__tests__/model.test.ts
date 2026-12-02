import { sampleDeps, TODAY } from '@/features/testing/sampleDb';

import { parsePercent, setAsideModel } from '../model';

it('§8.3: last 30 days received $937.50 → Taxes $234.38 · Retirement $93.75 · Total $328.13', () => {
  const { db } = sampleDeps();
  expect(setAsideModel(db, 'last_30_days', TODAY)).toMatchObject({
    receivedCents: 93750,
    taxesCents: 23438,
    retirementCents: 9375,
    totalCents: 32813,
    taxesPercent: 25,
    retirementPercent: 10,
  });
});

it('parses the percent boxes', () => {
  expect(parsePercent('')).toEqual({ value: null, error: false });
  expect(parsePercent('12.5')).toEqual({ value: 12.5, error: false });
  expect(parsePercent('101').error).toBe(true);
  expect(parsePercent('abc').error).toBe(true);
});
