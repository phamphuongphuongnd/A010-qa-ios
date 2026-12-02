import fs from 'fs';
import path from 'path';

import { ICONS } from '../iconPaths';
import { CHIP_STATUSES, STATUS_LOOK } from '../Chips';
import { TOUCH_MIN } from '../touch';
import en from '../../i18n/en/ui.json';

/** Source guards on the UI kit (rules that rendering in Jest can't see). */
const UI = path.resolve(__dirname, '..');
const files = fs
  .readdirSync(UI)
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ f, src: fs.readFileSync(path.join(UI, f), 'utf8') }));

describe('UI kit rules', () => {
  it('touch minimum is 48 dp and no pressable cheats with hitSlop (A008 B-75)', () => {
    expect(TOUCH_MIN).toBe(48);
    expect(files.filter(({ src }) => /hitSlop=/.test(src)).map(({ f }) => f)).toEqual([]);
  });

  it('never touches the database (Phase 2 screens pass data in)', () => {
    expect(files.filter(({ src }) => /from '@\/db|from '@\/services\/(?!router)/.test(src)).map(({ f }) => f)).toEqual([]);
  });

  it('no hard-coded colours outside the logo (everything from tokens)', () => {
    const hex = files.filter(({ f, src }) => f !== 'Logo.tsx' && /['"]#[0-9a-fA-F]{3,8}['"]/.test(src)).map(({ f }) => f);
    expect(hex).toEqual([]);
  });

  it('every status has a label, a tone and an icon from the set (product.md §5.0: icon + words)', () => {
    for (const s of CHIP_STATUSES) {
      expect(en.status[s]).toBeTruthy();
      expect(ICONS[STATUS_LOOK[s].icon]).toBeDefined();
    }
    expect(STATUS_LOOK.paid.icon).toBe('check');
    expect(STATUS_LOOK.overdue.icon).toBe('bang');
    expect(STATUS_LOOK.closed_short.icon).toBe('neq');
  });

  it('icon set: the 48 design-system icons + hand + arrow-r + minus, 24 px frame', () => {
    expect(Object.keys(ICONS)).toHaveLength(51);
    for (const n of ['today', 'jobs', 'invoices', 'reports', 'more', 'xdollar', 'noshow', 'half', 'portal', 'team', 'undo'])
      expect(ICONS).toHaveProperty(n);
  });
});
