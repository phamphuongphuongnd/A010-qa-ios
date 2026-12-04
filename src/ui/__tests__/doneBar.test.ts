/** iOS QA iOS-07: number / decimal pads get a "Done" bar on iOS only. */
import { needsDoneBar } from '../Fields';

describe('needsDoneBar', () => {
  it.each(['decimal-pad', 'number-pad', 'numeric', 'phone-pad'] as const)('iOS %s needs it', (kb) => {
    expect(needsDoneBar(kb, 'ios')).toBe(true);
  });
  it('text keyboards have a Return key', () => {
    expect(needsDoneBar('default', 'ios')).toBe(false);
    expect(needsDoneBar(undefined, 'ios')).toBe(false);
    expect(needsDoneBar('email-address', 'ios')).toBe(false);
  });
  it('Android keyboards have an action key', () => {
    expect(needsDoneBar('decimal-pad', 'android')).toBe(false);
  });
});
