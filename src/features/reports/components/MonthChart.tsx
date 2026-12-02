/**
 * S-16 "2026 by month": 12 stacked columns (1099 at the bottom in the brand colour, W-2 on top), legend, max label,
 * month initials; tapping a column picks the month shown in the caption under the chart. Plain Views (no chart lib).
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { formatUsd } from '@/domain/money';
import { MONTH_INITIALS, monthLong } from '@/features/invoices/format';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import { Card, Txt } from '@/ui';

import type { MonthBar } from '../model';

const HEIGHT = 120;

/** "$4k", "$950", "$1.2k". */
export function axisLabel(cents: number): string {
  const d = cents / 100;
  if (d >= 1000) return `$${Number((d / 1000).toFixed(1))}k`;
  return `$${Math.round(d)}`;
}

export function MonthChart({
  year,
  months,
  selected,
  onSelect,
  mode,
}: {
  year: number;
  months: MonthBar[];
  selected: number;
  onSelect: (index: number) => void;
  mode: 'job' | 'payment';
}) {
  const { colors } = useTheme();
  const max = Math.max(1, ...months.map((m) => m.c1099 + m.w2));
  const sel = months[selected] ?? months[0];
  return (
    <Card style={{ gap: 10 }}>
      <View style={styles.head}>
        <Txt variant="bodyStrong" accessibilityRole="header">
          {t('invoices:s16.chartTitle', { year })}
        </Txt>
        <View style={styles.legend}>
          <View style={[styles.swatch, { backgroundColor: colors.chart1099 }]} />
          <Txt variant="caption" color="inkMuted">
            {t('invoices:s16.legend1099')}
          </Txt>
          <View style={[styles.swatch, { backgroundColor: colors.chartW2 }]} />
          <Txt variant="caption" color="inkMuted">
            {t('invoices:s16.legendW2')}
          </Txt>
        </View>
      </View>
      <Txt variant="caption" color="inkMuted">
        {axisLabel(max)}
      </Txt>
      <View style={[styles.plot, { borderBottomColor: colors.line }]}>
        {months.map((m, i) => {
          const h1 = (m.c1099 / max) * HEIGHT;
          const h2 = (m.w2 / max) * HEIGHT;
          return (
            <Pressable
              key={m.month}
              style={styles.col}
              onPress={() => onSelect(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: i === selected }}
              accessibilityLabel={t('invoices:s16.barA11y', { month: monthLong(m.month), c1099: formatUsd(m.c1099), w2: formatUsd(m.w2) })}
            >
              <View style={{ height: HEIGHT, justifyContent: 'flex-end', width: '70%', opacity: i === selected ? 1 : 0.75 }}>
                {h2 > 0 ? <View style={{ height: Math.max(2, h2), backgroundColor: colors.chartW2, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} /> : null}
                {h1 > 0 ? (
                  <View style={{ height: Math.max(2, h1), backgroundColor: colors.chart1099, borderTopLeftRadius: h2 > 0 ? 0 : 3, borderTopRightRadius: h2 > 0 ? 0 : 3 }} />
                ) : null}
              </View>
              <Txt variant="caption" color={i === selected ? 'ink' : 'inkMuted'} weight={i === selected ? 600 : 400}>
                {MONTH_INITIALS[i]}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      <Txt variant="caption" color="inkMuted">
        {t(mode === 'job' ? 'invoices:s16.chartCaptionJob' : 'invoices:s16.chartCaptionPayment', {
          month: monthLong(sel.month).split(' ')[0],
          billed: formatUsd(sel.c1099),
          w2: formatUsd(sel.w2),
        })}
      </Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  plot: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1 },
  col: { flex: 1, alignItems: 'center', gap: 4, minHeight: 48 },
});
