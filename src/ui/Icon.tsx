import type { ComponentType } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { ICONS, type IconEl, type IconName } from './iconPaths';

export type { IconName } from './iconPaths';

/** Any icon component taking color + size (lucide-react-native icons fit) — for a one-off icon not in the set. */
export type IconComponent = ComponentType<{ color?: string; size?: number; strokeWidth?: number }>;
/** Terpbook icon name, or a component. */
export type IconSource = IconName | IconComponent;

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
  const els: readonly IconEl[] = ICONS[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {els.map((e, i) => {
        if (e.t === 'path') return <Path key={i} d={e.d} fill={e.fill ? color : 'none'} />;
        if (e.t === 'circle') return <Circle key={i} cx={e.cx} cy={e.cy} r={e.r} fill={e.fill ? color : 'none'} />;
        return <Rect key={i} x={e.x} y={e.y} width={e.width} height={e.height} rx={e.rx} fill="none" />;
      })}
    </Svg>
  );
}

/** Draws an `IconSource` (name from the set or a component). */
export function AnyIcon({ icon, size = 24, color, strokeWidth }: { icon: IconSource; size?: number; color: string; strokeWidth?: number }) {
  if (typeof icon === 'string') return <Icon name={icon} size={size} color={color} strokeWidth={strokeWidth} />;
  const C = icon;
  return <C color={color} size={size} strokeWidth={strokeWidth ?? 1.75} />;
}
