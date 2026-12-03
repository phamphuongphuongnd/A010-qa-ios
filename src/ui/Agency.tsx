import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { agencyColorKey, font, useTheme } from '@/theme';

import { W2Chip } from './Chips';
import { Txt } from './Txt';

/** 12 px agency dot (`color` = palette key stored in the DB: 'blue' … 'slate'). Decorative: the name always follows. */
export function AgencyDot({ color, size = 12 }: { color: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      importantForAccessibility="no"
      accessibilityElementsHidden
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors[agencyColorKey(color)] }}
    />
  );
}

/**
 * Dot + agency name (tb-agency): the main identity in every list (product.md §5.0). One line, ellipsis at the end;
 * `w2` adds the "W-2" chip. `textStyle` for a different size (rows use 15 semibold).
 */
export function AgencyName({
  name,
  color,
  w2,
  numberOfLines = 1,
  textStyle,
  style,
}: {
  name: string;
  color: string;
  w2?: boolean;
  numberOfLines?: number;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.row, style]}>
      <AgencyDot color={color} />
      <Txt numberOfLines={numberOfLines} style={[font(600, 16, 22), styles.name, textStyle]}>
        {name}
      </Txt>
      {w2 ? <W2Chip /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0, flexShrink: 1 },
  name: { flexShrink: 1 },
});
