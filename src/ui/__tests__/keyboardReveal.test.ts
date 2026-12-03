/** iOS QA B4 (run 46853981812, iPhone SE): the focused field above the keyboard; a compact sheet scrolls on to its footer. */
import { revealOffset } from '../keyboard';

describe('revealOffset (B4)', () => {
  // iPhone SE: window 667, keyboard top 407; scroll view from 72 to 667 (Screen) — content 900 high.
  const base = { offset: 0, view: { y: 72, height: 595 }, contentHeight: 900, keyboardTop: 407 };

  it('a field under the keyboard comes up to 16 above it', () => {
    expect(revealOffset({ ...base, field: { y: 400, height: 52 } })).toBe(400 + 52 - (407 - 16));
  });

  it('a field already above the keyboard: no scroll', () => {
    expect(revealOffset({ ...base, field: { y: 120, height: 52 } })).toBeNull();
  });

  it('never past the end of the content, never above 0', () => {
    expect(revealOffset({ ...base, field: { y: 2000, height: 52 } })).toBe(900 - 595);
    expect(revealOffset({ ...base, offset: 50, field: { y: 20, height: 52 } })).toBe(0);
    expect(revealOffset({ ...base, offset: 100, field: { y: 60, height: 52 } })).toBe(100 - (72 + 16 - 60));
  });

  it('a field taller than the room keeps its top in view', () => {
    expect(revealOffset({ ...base, field: { y: 300, height: 400 } })).toBe(300 - (72 + 16));
  });

  it('compact sheet (toEnd): scrolls on to the end while the field stays in view', () => {
    // S-22 password sheet: scroll view 120..407 (sits on the keyboard), content 330 → 43 more to show the button.
    const sheet = { offset: 0, view: { y: 120, height: 287 }, contentHeight: 330, keyboardTop: 407 };
    expect(revealOffset({ ...sheet, field: { y: 260, height: 52 } })).toBeNull();
    expect(revealOffset({ ...sheet, field: { y: 260, height: 52 }, toEnd: true })).toBe(43);
    // The first field near the top: only as far as its top allows.
    expect(revealOffset({ ...sheet, field: { y: 150, height: 52 }, toEnd: true })).toBe(150 - 136);
  });
});
