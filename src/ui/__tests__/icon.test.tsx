/**
 * perf3: `Icon` draws react-native-svg's native components with precomputed props. They must be exactly what the
 * library's own <Svg> / <Path> / <Circle> / <Rect> classes send (the reference below is the pre-perf3 Icon), for every
 * icon, size, stroke and the colours the app uses — then the icons look the same on both platforms.
 */
import { act, type ReactElement } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { createRoot, type TestInstance } from 'test-renderer';

import { palettes } from '@/theme';

import { Icon } from '../Icon';
import { ICONS, type IconEl, type IconName } from '../iconPaths';

function Reference({ name, size = 24, color, strokeWidth = 1.75 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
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

type Host = { type: string; props: Record<string, unknown>; children: Host[] };

function hostTree(el: ReactElement): Host[] {
  const root = createRoot();
  act(() => root.render(el));
  const conv = (n: TestInstance): Host => {
    const props: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(n.props)) if (k !== 'children' && typeof v !== 'function' && v !== undefined) props[k] = v;
    return { type: String(n.type), props: JSON.parse(JSON.stringify(props)), children: n.children.filter((c): c is TestInstance => typeof c !== 'string').map(conv) };
  };
  const out = root.container.children.filter((c): c is TestInstance => typeof c !== 'string').map(conv);
  act(() => root.unmount());
  return out;
}

const names = Object.keys(ICONS) as IconName[];
const colors = [...new Set([...Object.values(palettes.light), ...Object.values(palettes.dark), 'transparent'])].filter((c) => typeof c === 'string') as string[];

it('every icon: same native views and props as the react-native-svg classes', () => {
  for (const name of names) {
    for (const [size, stroke] of [
      [24, undefined],
      [15, 2.2],
      [20, 2],
      [16, undefined],
    ] as const) {
      expect(hostTree(<Icon name={name} size={size} strokeWidth={stroke} color="#1d5c4c" />)).toEqual(
        hostTree(<Reference name={name} size={size} strokeWidth={stroke} color="#1d5c4c" />),
      );
    }
  }
});

it('every theme colour gives the same brush', () => {
  for (const color of colors) {
    expect(hostTree(<Icon name="bang" size={15} strokeWidth={2.2} color={color} />)).toEqual(hostTree(<Reference name="bang" size={15} strokeWidth={2.2} color={color} />));
  }
});

it('re-uses one element per name / size / colour / stroke', () => {
  const a = Icon({ name: 'check', size: 15, color: '#000000', strokeWidth: 2.2 });
  expect(Icon({ name: 'check', size: 15, color: '#000000', strokeWidth: 2.2 })).toBe(a);
  expect(Icon({ name: 'check', size: 15, color: '#000001', strokeWidth: 2.2 })).not.toBe(a);
});
