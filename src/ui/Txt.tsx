import { Text, type TextProps, type TextStyle } from 'react-native';

import { FONT_FAMILY, useTheme, type ColorKey, type FontWeight, type TypeKey } from '@/theme';

export interface TxtProps extends TextProps {
  /** Type style of the design system (default body). */
  variant?: TypeKey;
  /** Colour token (default ink). */
  color?: ColorKey;
  align?: TextStyle['textAlign'];
  weight?: FontWeight;
}

/**
 * Text in the design's type scale (IBM Plex Sans, tabular numbers). Scales with the phone's font size
 * (allowFontScaling stays on — product.md §5.0: text up to 200 %).
 */
export function Txt({ variant = 'body', color = 'ink', align, weight, style, ...rest }: TxtProps) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[
        t.type[variant],
        { color: t.colors[color] },
        align ? { textAlign: align } : null,
        weight ? { fontFamily: FONT_FAMILY[weight] } : null,
        style,
      ]}
    />
  );
}
