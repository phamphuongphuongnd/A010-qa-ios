import type { ComponentType, ReactElement, ReactNode } from 'react';
import { Platform, processColor, StyleSheet } from 'react-native';
import { RNSVGCircle, RNSVGGroup, RNSVGPath, RNSVGRect, RNSVGSvgAndroid, RNSVGSvgIOS } from 'react-native-svg';

import { ICONS, type IconEl, type IconName } from './iconPaths';

export type { IconName } from './iconPaths';

/** Any icon component taking color + size (lucide-react-native icons fit) — for a one-off icon not in the set. */
export type IconComponent = ComponentType<{ color?: string; size?: number; strokeWidth?: number }>;
/** Terpbook icon name, or a component. */
export type IconSource = IconName | IconComponent;

// perf3: an icon is drawn straight with react-native-svg's native components (exported by the library) and the exact
// props its <Svg> / <G> / <Path> / <Circle> / <Rect> classes would compute — computed ONCE per name / size / colour /
// stroke and kept. The classes re-ran all their prop extraction (styles, brushes, responders, view box) on every
// mount: ~1.7 ms per icon vs 0.3 ms per View in jest, the most expensive part of a status chip / job card / row.
// src/ui/__tests__/icon.test.tsx checks the native props are identical to the classes' for every icon.

const svgStyle = StyleSheet.create({ svg: { backgroundColor: 'transparent', borderWidth: 0 } }).svg;
const NONE: null = null;
const INHERITED = Object.freeze(['fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin']);
const FILL_ONLY = Object.freeze(['fill']);
const ROUND = 1;
// The library passes these through untyped (its <Svg> spreads its own props onto the native view).
const SvgRoot = (Platform.OS === 'android' ? RNSVGSvgAndroid : RNSVGSvgIOS) as unknown as ComponentType<Record<string, unknown> & { children?: ReactNode }>;

function brush(color: string) {
  // extractBrush: 'none' → null, else { type: 0 (solid), payload: processColor(c) }.
  return { type: 0, payload: processColor(color) as number };
}

function element(e: IconEl, i: number, fill: { type: number; payload: number }): ReactElement {
  if (e.t === 'path') return <RNSVGPath key={i} fill={e.fill ? fill : NONE} propList={FILL_ONLY} d={e.d} />;
  if (e.t === 'circle') return <RNSVGCircle key={i} fill={e.fill ? fill : NONE} propList={FILL_ONLY} cx={e.cx} cy={e.cy} r={e.r} />;
  return <RNSVGRect key={i} fill={NONE} propList={FILL_ONLY} x={e.x} y={e.y} width={e.width} height={e.height} rx={e.rx} ry={undefined} />;
}

const cache = new Map<string, ReactElement>();
const CACHE_MAX = 600;

function build(name: IconName, size: number, color: string, strokeWidth: number): ReactElement {
  const stroke = brush(color);
  const els: readonly IconEl[] = ICONS[name];
  return (
    <SvgRoot
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      focusable={false}
      style={[svgStyle, { width: size, height: size, flex: 0 }]}
      bbWidth={size}
      bbHeight={size}
      minX={0}
      minY={0}
      vbWidth={24}
      vbHeight={24}
      align="xMidYMid"
      meetOrSlice={0}
    >
      <RNSVGGroup fill={NONE} stroke={stroke} strokeWidth={strokeWidth} strokeLinecap={ROUND} strokeLinejoin={ROUND} propList={INHERITED}>
        {els.map((e, i) => element(e, i, stroke))}
      </RNSVGGroup>
    </SvgRoot>
  );
}

/**
 * Terpbook's own icon set (design system › Icons): 24 px frame, 1.75 stroke, round caps. Status chips draw them at
 * 15 px / 2.2 stroke. Decorative by default (hidden from screen readers) — the text beside it says what it means.
 */
export function Icon({
  name,
  size = 24,
  color,
  strokeWidth = 1.75,
}: {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  const key = `${name}|${size}|${color}|${strokeWidth}`;
  let el = cache.get(key);
  if (!el) {
    if (cache.size >= CACHE_MAX) cache.clear();
    el = build(name, size, color, strokeWidth);
    cache.set(key, el);
  }
  return el;
}

/** Draws an `IconSource` (name from the set or a component). */
export function AnyIcon({ icon, size = 24, color, strokeWidth }: { icon: IconSource; size?: number; color: string; strokeWidth?: number }) {
  if (typeof icon === 'string') return <Icon name={icon} size={size} color={color} strokeWidth={strokeWidth} />;
  const C = icon;
  return <C color={color} size={size} strokeWidth={strokeWidth ?? 1.75} />;
}
