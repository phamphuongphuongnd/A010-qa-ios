import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { palettes } from '@/theme';

/**
 * App icon and mark, copied from the design system's Logos group (terpbook-app-icon.svg / terpbook-mark.svg): a ledger
 * book in `surface` on a `brand` square (22 % corners) with a ✓ on an amber circle. Fixed colours (a logo does not
 * follow the theme). Used on S-23 About and in the gallery; the launcher icon PNGs in assets/images come from the same
 * drawing (scripts in the 1D report).
 */
const BRAND = palettes.light.brand;
const PAPER = palettes.light.surface;
const AMBER = palettes.light.statusWarnBg;

export function AppIcon({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect width={100} height={100} rx={22} fill={BRAND} />
      <G transform="translate(-7.5 -5.5)">
        <Path d="M30 26h30a10 10 0 0 1 10 10v40H40a10 10 0 0 1-10-10z" fill={PAPER} />
        <Path d="M30 66a10 10 0 0 1 10-10h30" fill="none" stroke={BRAND} strokeWidth={4} strokeLinecap="round" />
        <Path d="M40 37h20" stroke={BRAND} strokeWidth={4} strokeLinecap="round" />
        <Path d="M40 45h12" stroke={BRAND} strokeWidth={4} strokeLinecap="round" opacity={0.55} />
        <Circle cx={70} cy={70} r={15} fill={AMBER} />
        <Path d="M63.5 70.5l4.5 4.5 8.5-9" fill="none" stroke={BRAND} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </Svg>
  );
}

/** One-colour mark (small sizes, paper). `color` default brand. */
export function LogoMark({ size = 32, color = BRAND }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="22 20 68 68" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M30 26h30a10 10 0 0 1 10 10v40H40a10 10 0 0 1-10-10z" fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" />
      <Path d="M30 66a10 10 0 0 1 10-10h30M40 37h20M40 45h12" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={70} cy={70} r={13} fill={PAPER} stroke={color} strokeWidth={4} />
      <Path d="M64.5 70.5l4 4 7-7.5" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
