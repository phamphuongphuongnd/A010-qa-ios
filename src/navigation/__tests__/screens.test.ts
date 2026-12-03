import fs from 'fs';
import path from 'path';

import { GATED_ROUTES, routeName, SCREENS, SHEET_ROUTES, type ScreenInfo } from '../screens';

const ROOT = path.join(__dirname, '../../..');

function appFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? appFiles(p) : [path.relative(ROOT, p).replace(/\\/g, '/')];
  });
}

const LAYOUT_FILES = ['app/_layout.tsx', 'app/(tabs)/_layout.tsx', 'app/+not-found.tsx'];
const listed = Object.values(SCREENS as Record<string, ScreenInfo>).flatMap((s) => s.routes);

describe('screen table (product.md §5 ↔ app/)', () => {
  it('every listed route file exists', () => {
    for (const f of listed) expect(fs.existsSync(path.join(ROOT, f))).toBe(true);
  });

  it('every file under app/ is a listed screen or a layout', () => {
    const extra = appFiles(path.join(ROOT, 'app')).filter((f) => !listed.includes(f) && !LAYOUT_FILES.includes(f));
    expect(extra).toEqual([]);
  });

  it('covers every screen id of product.md (S-01…S-24 + sub-screens)', () => {
    const ids = Object.keys(SCREENS).filter((k) => k.startsWith('S-'));
    for (let n = 1; n <= 24; n++) expect(ids).toContain(`S-${String(n).padStart(2, '0')}`);
  });

  it('sheets and gated routes never overlap; tabs and S-01 stay out of the gate list', () => {
    expect(SHEET_ROUTES.filter((r) => GATED_ROUTES.includes(r))).toEqual([]);
    expect(SHEET_ROUTES).toEqual(
      expect.arrayContaining(['jobs/[id]/complete', 'jobs/[id]/outcome', 'jobs/[id]/expense', 'invoices/[id]/payment']),
    );
    expect(GATED_ROUTES.some((r) => r.startsWith('(tabs)'))).toBe(false);
    expect(GATED_ROUTES).not.toContain('onboarding/index');
    expect(routeName('app/jobs/[id]/index.tsx')).toBe('jobs/[id]/index');
  });

  it('every screen has an English title', () => {
    for (const s of Object.values(SCREENS as Record<string, ScreenInfo>)) {
      const title = s.title();
      expect(title).not.toMatch(/^[a-z]+:s\d/);
      expect(title.length).toBeGreaterThan(0);
    }
  });
});
