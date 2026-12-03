import type { TextStyle } from 'react-native';

import raw from '../../design/design-tokens.json';

/**
 * Design tokens of the Terpbook design system (design/design-system-link.md), read from `design/design-tokens.json` —
 * a copy of the system's tokens.json, never typed in by hand. Token names become camelCase keys (`surface-raised` →
 * `surfaceRaised`, `status-warn-fg` → `statusWarnFg`). A token missing from the JSON fails at import (and in
 * tokens.test.ts). Same values as the CSS `:root` / `[data-theme="dark"]` of design/terpbook-hifi-mockup.html.
 */

export type Scheme = 'light' | 'dark';

/** Colour token names as in design-tokens.json (device-bezel is mockup-only and left out). */
export const COLOR_NAMES = [
  'surface',
  'surface-raised',
  'surface-sunken',
  'scrim',
  'line',
  'line-strong',
  'ink',
  'ink-muted',
  'ink-faint',
  'brand',
  'brand-pressed',
  'brand-soft',
  'on-brand',
  'on-brand-soft',
  'focus',
  'inverse-surface',
  'inverse-ink',
  'inverse-accent',
  'danger',
  'on-danger',
  'status-draft-fg',
  'status-draft-bg',
  'status-sent-fg',
  'status-sent-bg',
  'status-warn-fg',
  'status-warn-bg',
  'status-paid-fg',
  'status-paid-bg',
  'status-alert-fg',
  'status-alert-bg',
  'status-portal-fg',
  'status-portal-bg',
  'agency-blue',
  'agency-orange',
  'agency-purple',
  'agency-green',
  'agency-red',
  'agency-sky',
  'agency-pink',
  'agency-slate',
  'chart-1099',
  'chart-w2',
  'paper',
  'paper-ink',
  'paper-muted',
  'paper-line',
] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

type Camel<S extends string> = S extends `${infer A}-${infer B}` ? `${A}${Camel<Capitalize<B>>}` : S;
export type ColorKey = Camel<ColorName>;
/** One theme's colours: `colors.surfaceRaised`, `colors.inkMuted`, `colors.statusPaidBg`… */
export type Palette = Record<ColorKey, string>;

export const camel = (name: string) => name.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const px = (v: string) => {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) throw new Error(`design-tokens.json: "${v}" is not a px value`);
  return n;
};

type RawColor = { name: string; value: { light: string; dark: string } };

function buildPalettes(): Record<Scheme, Palette> {
  const list = raw.color.tokens as RawColor[];
  const find = (name: string) => {
    const tok = list.find((t) => t.name === name);
    if (!tok) throw new Error(`design-tokens.json: colour "${name}" missing`);
    return tok;
  };
  // "{brand}" → the brand token's value in the same theme.
  const resolve = (v: string, scheme: Scheme, depth = 0): string => {
    const m = /^\{(.+)\}$/.exec(v);
    if (!m) return v;
    if (depth > 3) throw new Error(`design-tokens.json: alias loop at "${v}"`);
    return resolve(find(m[1]!).value[scheme], scheme, depth + 1);
  };
  const light = {} as Palette;
  const dark = {} as Palette;
  for (const name of COLOR_NAMES) {
    const tok = find(name);
    const key = camel(name) as ColorKey;
    light[key] = resolve(tok.value.light, 'light').toLowerCase();
    dark[key] = resolve(tok.value.dark, 'dark').toLowerCase();
  }
  return { light, dark };
}

export const palettes: Record<Scheme, Palette> = buildPalettes();

// ---------- agency colours ----------

/** The 8 agency palette keys stored in `agencies.color` / `w2_employers.color` (S-09 picker order). */
export const AGENCY_COLORS = ['blue', 'orange', 'purple', 'green', 'red', 'sky', 'pink', 'slate'] as const;
export type AgencyColor = (typeof AGENCY_COLORS)[number];

/** `'blue'` → `colors.agencyBlue`. Unknown keys (a future colour in an old backup) fall back to slate. */
export function agencyColorKey(color: string): ColorKey {
  const c = (AGENCY_COLORS as readonly string[]).includes(color) ? color : 'slate';
  return camel(`agency-${c}`) as ColorKey;
}

// ---------- type ----------

/** IBM Plex Sans is linked at four weights (app.json expo-font on Android, useFonts on iOS). */
export const FONT_FAMILY = {
  400: 'IBMPlexSans_400Regular',
  500: 'IBMPlexSans_500Medium',
  600: 'IBMPlexSans_600SemiBold',
  700: 'IBMPlexSans_700Bold',
} as const;
export type FontWeight = keyof typeof FONT_FAMILY;

export function plexFamily(weight: number): string {
  if (weight >= 700) return FONT_FAMILY[700];
  if (weight >= 600) return FONT_FAMILY[600];
  if (weight >= 500) return FONT_FAMILY[500];
  return FONT_FAMILY[400];
}

const fonts = new Map<string, TextStyle>();

/**
 * A text style from weight / size / line height (px) and letter spacing (em). Numbers are always tabular
 * (design: `font-variant-numeric: tabular-nums` on body) so amounts and times line up in columns.
 * perf3: one shared (frozen) style object per weight / size / line height / spacing — `font(600, 15, 22)` is called in
 * every row's render; a fresh object + `fontVariant` array each time made React Native diff the text style again.
 */
export function font(weight: number, size: number, lineHeight: number, letterSpacingEm = 0): TextStyle {
  const key = `${weight}/${size}/${lineHeight}/${letterSpacingEm}`;
  let f = fonts.get(key);
  if (!f) {
    const base: TextStyle = { fontFamily: plexFamily(weight), fontSize: size, lineHeight, fontVariant: Object.freeze(['tabular-nums']) as TextStyle['fontVariant'] };
    f = Object.freeze(letterSpacingEm ? { ...base, letterSpacing: Math.round(letterSpacingEm * size * 100) / 100 } : base);
    fonts.set(key, f);
  }
  return f;
}

export const TYPE_NAMES = [
  'display',
  'title-lg',
  'title',
  'headline',
  'body',
  'body-strong',
  'callout',
  'label',
  'caption',
  'overline',
  'amount-xl',
  'amount-lg',
  'amount',
] as const;
export type TypeName = (typeof TYPE_NAMES)[number];
export type TypeKey = Camel<TypeName>;

function buildType(): Record<TypeKey, TextStyle> {
  const out = {} as Record<TypeKey, TextStyle>;
  const styles = raw.type.groups.flatMap((g) => g.styles) as {
    name: string;
    fontSize: string;
    lineHeight: string;
    fontWeight: number;
    letterSpacing?: string;
  }[];
  for (const name of TYPE_NAMES) {
    const s = styles.find((x) => x.name === name);
    if (!s) throw new Error(`design-tokens.json: type style "${name}" missing`);
    const style = font(s.fontWeight, px(s.fontSize), px(s.lineHeight), s.letterSpacing ? parseFloat(s.letterSpacing) : 0);
    // overline is "uppercase group labels".
    out[camel(name) as TypeKey] = name === 'overline' ? { ...style, textTransform: 'uppercase' } : style;
  }
  return out;
}

/** Type scale: `type.titleLg`, `type.headline`, `type.amount`… */
export const type: Record<TypeKey, TextStyle> = buildType();

// ---------- spacing / radius / size ----------

function scale<K extends string>(group: { tokens: { name: string; value: string }[] }, prefix: string, keys: readonly K[]) {
  const out = {} as Record<K, number>;
  for (const k of keys) {
    const tok = group.tokens.find((t) => t.name === `${prefix}${k}`);
    if (!tok) throw new Error(`design-tokens.json: "${prefix}${k}" missing`);
    out[k] = px(tok.value);
  }
  return out;
}

/** space[1] = 4 · 2 = 8 · 3 = 12 · 4 = 16 · 5 = 20 · 6 = 24 · 8 = 32 · 10 = 40. */
export const space = scale(raw.spacing, 'space-', ['1', '2', '3', '4', '5', '6', '8', '10'] as const) as Record<
  1 | 2 | 3 | 4 | 5 | 6 | 8 | 10,
  number
>;
/** radius.xs 6 · sm 10 · md 14 · lg 18 · xl 28 · pill 999. */
export const radius = scale(raw.radius, 'radius-', ['xs', 'sm', 'md', 'lg', 'xl', 'pill'] as const);
const sizeRaw = scale(raw.size, 'size-', ['touch', 'button-primary', 'button', 'input', 'tabbar'] as const);
/** size.touch 48 · buttonPrimary 52 · button 48 · input 52 · tabbar 64 · contentMax 600 (README: tablet column). */
export const size = {
  touch: sizeRaw.touch,
  buttonPrimary: sizeRaw['button-primary'],
  button: sizeRaw.button,
  input: sizeRaw.input,
  tabbar: sizeRaw.tabbar,
  contentMax: 600,
};

// ---------- shadow ----------

export interface Shadows {
  /** CSS box-shadow strings for `style.boxShadow` (RN ≥ 0.76). */
  card: string;
  raised: string;
  sheet: string;
}

function buildShadows(): Record<Scheme, Shadows> {
  const get = (name: string) => {
    const tok = (raw.shadow.tokens as RawColor[]).find((t) => t.name === name);
    if (!tok) throw new Error(`design-tokens.json: shadow "${name}" missing`);
    return tok.value;
  };
  const card = get('shadow-card');
  const raised = get('shadow-raised');
  const sheet = get('shadow-sheet');
  return {
    light: { card: card.light, raised: raised.light, sheet: sheet.light },
    dark: { card: card.dark, raised: raised.dark, sheet: sheet.dark },
  };
}

export const shadows: Record<Scheme, Shadows> = buildShadows();
