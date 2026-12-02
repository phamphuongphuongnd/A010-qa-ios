import fs from 'fs';
import path from 'path';

import raw from '../../../design/design-tokens.json';
import { contrastRatio } from '../contrast';
import { resolveScheme, THEMES, withAlpha } from '../ThemeProvider';
import {
  AGENCY_COLORS,
  COLOR_NAMES,
  agencyColorKey,
  palettes,
  plexFamily,
  radius,
  shadows,
  size,
  space,
  type,
  type Palette,
  type Scheme,
} from '../tokens';

const camel = (n: string) => n.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase()) as keyof Palette;

/** `--name: value;` pairs of one CSS block of the Hi-Fi mockup. */
function cssBlock(selector: string): Record<string, string> {
  const html = fs.readFileSync(path.join(__dirname, '../../../design/terpbook-hifi-mockup.html'), 'utf8');
  const start = html.indexOf(selector);
  const body = html.slice(html.indexOf('{', start) + 1, html.indexOf('}', start));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

describe('tokens = design system tokens.json = mockup CSS', () => {
  it('light and dark have exactly the same keys, every value a colour', () => {
    expect(Object.keys(palettes.light).sort()).toEqual(Object.keys(palettes.dark).sort());
    expect(Object.keys(palettes.light)).toHaveLength(COLOR_NAMES.length);
    for (const s of ['light', 'dark'] as const)
      for (const v of Object.values(palettes[s])) expect(v).toMatch(/^(#[0-9a-f]{6}|rgba\([\d.,\s]+\))$/);
  });

  it('every app colour token of the JSON is read (device-bezel is mockup-only)', () => {
    const names = (raw.color.tokens as { name: string }[]).map((t) => t.name).filter((n) => n !== 'device-bezel');
    expect(names.sort()).toEqual([...COLOR_NAMES].sort());
  });

  it.each([
    ['light', ':root, [data-theme="light"]'],
    ['dark', '[data-theme="dark"]'],
  ] as const)('%s palette equals the mockup CSS variables', (scheme, selector) => {
    const css = cssBlock(selector);
    for (const name of COLOR_NAMES) {
      const v = css[name]!;
      const expected = v === 'var(--brand)' ? css.brand! : v;
      expect([name, palettes[scheme][camel(name)]]).toEqual([name, expected.toLowerCase()]);
    }
    expect(shadows[scheme]).toEqual({ card: css['shadow-card'], raised: css['shadow-raised'], sheet: css['shadow-sheet'] });
  });

  it('reads type, spacing, radius, size from the JSON (= mockup :root)', () => {
    expect(type.titleLg).toMatchObject({ fontSize: 28, lineHeight: 34, fontFamily: 'IBMPlexSans_700Bold', letterSpacing: -0.28 });
    expect(type.title).toMatchObject({ fontSize: 20, lineHeight: 26, fontFamily: 'IBMPlexSans_600SemiBold' });
    expect(type.body).toMatchObject({ fontSize: 16, lineHeight: 24, fontFamily: 'IBMPlexSans_400Regular' });
    expect(type.label).toMatchObject({ fontSize: 14, lineHeight: 20, fontFamily: 'IBMPlexSans_500Medium' });
    expect(type.caption).toMatchObject({ fontSize: 13, lineHeight: 18 });
    expect(type.overline).toMatchObject({ fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.72 });
    expect(type.amountXl).toMatchObject({ fontSize: 36, lineHeight: 42, fontFamily: 'IBMPlexSans_600SemiBold' });
    // Every style uses tabular numerals (mockup: font-variant-numeric on body).
    for (const s of Object.values(type)) expect(s.fontVariant).toEqual(['tabular-nums']);
    const css = cssBlock(':root {');
    expect(space).toEqual({ 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 });
    expect(radius).toEqual({ xs: 6, sm: 10, md: 14, lg: 18, xl: 28, pill: 999 });
    expect(size).toEqual({ touch: 48, buttonPrimary: 52, button: 48, input: 52, tabbar: 64, contentMax: 600 });
    expect(`${size.tabbar}px`).toBe(css['size-tabbar']);
    expect(`${radius.lg}px`).toBe(css['radius-lg']);
  });

  it('maps weights to the four linked IBM Plex Sans files', () => {
    expect([400, 500, 600, 700].map(plexFamily)).toEqual([
      'IBMPlexSans_400Regular',
      'IBMPlexSans_500Medium',
      'IBMPlexSans_600SemiBold',
      'IBMPlexSans_700Bold',
    ]);
  });

  it('app.json links exactly those four font files (Android)', () => {
    const app = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../app.json'), 'utf8')).expo;
    const font = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-font')[1];
    const files: string[] = font.android.fonts;
    expect(files.map((f) => path.basename(f, '.ttf')).sort()).toEqual([400, 500, 600, 700].map(plexFamily).sort());
    for (const f of files) expect(fs.existsSync(path.join(__dirname, '../../..', f))).toBe(true);
  });

  it('agency palette keys → colour tokens (unknown → slate)', () => {
    expect(AGENCY_COLORS).toHaveLength(8);
    for (const c of AGENCY_COLORS) expect(palettes.light[agencyColorKey(c)]).toMatch(/^#/);
    expect(agencyColorKey('blue')).toBe('agencyBlue');
    expect(agencyColorKey('teal')).toBe('agencySlate');
  });
});

describe('theme', () => {
  it('follows the phone unless forced', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(THEMES.dark.colors.brand).toBe('#74c7ab');
    expect(THEMES.light.dark).toBe(false);
  });

  it('withAlpha', () => {
    expect(withAlpha('#1d5c4c', 0.12)).toBe('rgba(29,92,76,0.12)');
  });
});

/**
 * WCAG AA in BOTH themes: 4.5:1 for every text pair the design system README names, 3:1 for control edges, focus ring
 * and icons. Disabled labels (ink-faint) are exempt (WCAG 1.4.3) and not listed.
 */
describe.each<Scheme>(['light', 'dark'])('contrast AA — %s', (scheme) => {
  const c = palettes[scheme];
  const surfaces: (keyof Palette)[] = ['surface', 'surfaceRaised', 'surfaceSunken'];
  const text: [string, keyof Palette, keyof Palette][] = [
    ...surfaces.flatMap((s) => [
      [`ink on ${s}`, 'ink', s] as [string, keyof Palette, keyof Palette],
      [`ink-muted on ${s}`, 'inkMuted', s] as [string, keyof Palette, keyof Palette],
    ]),
    ['brand text / links on surface', 'brand', 'surface'],
    ['brand text / links on cards', 'brand', 'surfaceRaised'],
    ['danger text on surface', 'danger', 'surface'],
    ['danger text / errors on cards', 'danger', 'surfaceRaised'],
    ['primary button', 'onBrand', 'brand'],
    ['primary button pressed', 'onBrand', 'brandPressed'],
    ['tonal button / Upcoming chip / selected chip', 'onBrandSoft', 'brandSoft'],
    ['destructive button', 'onDanger', 'danger'],
    ['snackbar text', 'inverseInk', 'inverseSurface'],
    ['snackbar action', 'inverseAccent', 'inverseSurface'],
    ['Draft chip', 'statusDraftFg', 'statusDraftBg'],
    ['Sent chip', 'statusSentFg', 'statusSentBg'],
    ['warn chip / banner', 'statusWarnFg', 'statusWarnBg'],
    ['Paid chip', 'statusPaidFg', 'statusPaidBg'],
    ['alert chip / callout', 'statusAlertFg', 'statusAlertBg'],
    ['Portal chip', 'statusPortalFg', 'statusPortalBg'],
    ['overdue amount on cards', 'statusAlertFg', 'surfaceRaised'],
    ['W-2 chip', 'inkMuted', 'surfaceRaised'],
    ['line-group overline on sunken band', 'inkMuted', 'surfaceSunken'],
    ['callout neutral', 'inkMuted', 'surfaceSunken'],
    ['warn banner icon circle', 'statusWarnFg', 'surfaceRaised'],
  ];
  it.each(text)('%s ≥ 4.5', (_, fg, bg) => {
    expect(contrastRatio(c[fg], c[bg])).toBeGreaterThanOrEqual(4.5);
  });

  const edges: [string, keyof Palette, keyof Palette][] = [
    ['input / secondary button / switch-off border on cards', 'lineStrong', 'surfaceRaised'],
    ['input border on surface', 'lineStrong', 'surface'],
    ['focus ring on cards', 'focus', 'surfaceRaised'],
    ['focus ring on surface', 'focus', 'surface'],
    ['switch on / focused input (brand) on cards', 'brand', 'surfaceRaised'],
    ['selected chip border on cards', 'brand', 'surfaceRaised'],
    ...AGENCY_COLORS.map((a) => [`agency dot ${a} on cards`, agencyColorKey(a), 'surfaceRaised'] as [string, keyof Palette, keyof Palette]),
  ];
  it.each(edges)('%s ≥ 3', (_, fg, bg) => {
    expect(contrastRatio(c[fg], c[bg])).toBeGreaterThanOrEqual(3);
  });
});
