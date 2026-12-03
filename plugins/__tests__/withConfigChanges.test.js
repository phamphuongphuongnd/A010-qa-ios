const { addConfigChanges } = require('../withConfigChanges');

describe('withConfigChanges (B-05)', () => {
  it('adds fontScale and density once, keeping the existing flags', () => {
    const base = 'keyboard|keyboardHidden|orientation|screenSize|uiMode';
    const out = addConfigChanges(base);
    expect(out).toBe(`${base}|fontScale|density`);
    expect(addConfigChanges(out)).toBe(out);
  });
  it('works when the attribute is missing', () => {
    expect(addConfigChanges(undefined)).toBe('fontScale|density');
  });
});
