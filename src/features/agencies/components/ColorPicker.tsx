/** S-09 / S-10 "Color": the 8 agency colours as 40 px swatches (48 dp touch), the chosen one ringed with a tick. */
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AGENCY_COLORS, agencyColorKey, useTheme } from '@/theme';
import { FieldShell, Icon } from '@/ui';

export function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  const { t } = useTranslation('agencies');
  const { colors } = useTheme();
  return (
    <FieldShell label={label}>
      <View style={styles.row} accessibilityRole="radiogroup">
        {AGENCY_COLORS.map((c) => {
          const on = c === value;
          return (
            <Pressable
              key={c}
              onPress={() => onChange(c)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={t(`colors.${c}`)}
              style={styles.hit}
              testID={`color-${c}`}
            >
              <View style={[styles.ring, on && { borderColor: colors.ink }]}>
                <View style={[styles.swatch, { backgroundColor: colors[agencyColorKey(c)] }]}>
                  {on ? <Icon name="check" size={18} color={colors.onBrand} /> : null}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </FieldShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  hit: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
