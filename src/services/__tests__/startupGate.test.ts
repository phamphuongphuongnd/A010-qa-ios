import { afterFirstScreen, firstScreenSettled, resetStartupGate } from '../startupGate';

beforeEach(resetStartupGate);

it('runs waiting jobs once, when the first screen settles; later ones at once', () => {
  const ran: string[] = [];
  afterFirstScreen(() => ran.push('a'));
  const cancel = afterFirstScreen(() => ran.push('cancelled'));
  afterFirstScreen(() => {
    throw new Error('one job failing');
  });
  afterFirstScreen(() => ran.push('b'));
  cancel();
  expect(ran).toEqual([]);
  firstScreenSettled();
  firstScreenSettled();
  expect(ran).toEqual(['a', 'b']);
  afterFirstScreen(() => ran.push('late'));
  expect(ran).toEqual(['a', 'b', 'late']);
});
