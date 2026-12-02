import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { t } from '@/i18n';
import { font, useTheme } from '@/theme';

import { TextButton } from './Button';
import { Icon, type IconName } from './Icon';
import { billingStacked } from './textLayout';
import { Txt } from './Txt';

export interface BillingStep {
  /** "Worked 1 h 10 min", "2.0 h × $60.00". */
  text: string;
  /** Second line, muted ("9:00–10:10 AM", "15-min increment", "2-hour minimum"). */
  detail?: string;
  /** Right-hand value ("$60.00/h", "$120.00"); empty for explanation-only steps. */
  value?: string;
  /** clock (worked) · arrow-r (rounded / raised) · dollar (rate) · check (the multiplication) · car · moon · team… */
  icon: IconName;
  /** The calculation step: dashed rule above it. */
  calc?: boolean;
}

/**
 * "How this was billed" (mockup Components › Billing breakdown; S-06, S-09 Try a job, S-12 line detail). Steps read as
 * a sentence each (product.md: every number explainable in one sentence), a 2 px ink rule, then the total. From 130 %
 * text each step becomes a vertical card (value under the words) — product.md §5.0. `stacked` forces it (gallery).
 */
export function BillingBreakdown({
  steps,
  total,
  rulesDate,
  onViewRules,
  stacked: forced,
  totalLabel,
}: {
  steps: BillingStep[];
  /** Formatted total ("$120.00"). */
  total: string;
  /** "Nov 17, 2026" → "Rules as of Nov 17, 2026". */
  rulesDate?: string;
  onViewRules?: () => void;
  stacked?: boolean;
  totalLabel?: string;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = forced ?? billingStacked(fontScale);
  return (
    <View>
      {steps.map((s, i) => [
        s.calc ? <DashedRule key={`rule${i}`} color={colors.lineStrong} /> : null,
        <View
          key={i}
          accessible
          accessibilityLabel={[s.text, s.detail, s.value].filter(Boolean).join(', ')}
          style={[styles.step, s.calc && { marginTop: 2, paddingTop: 12 }]}
        >
          <View style={[styles.ic, { backgroundColor: colors.surfaceSunken }]}>
            <Icon name={s.icon} size={14} strokeWidth={2.2} color={colors.inkMuted} />
          </View>
          <View style={[styles.body, !stacked && styles.bodyRow]}>
            <View style={styles.words}>
              <Txt style={font(400, 15, 22)}>{s.text}</Txt>
              {s.detail ? <Txt style={[font(400, 13, 18), { color: colors.inkMuted }]}>{s.detail}</Txt> : null}
            </View>
            {s.value ? <Txt style={[font(600, 15, 22), !stacked && styles.valueRight]}>{s.value}</Txt> : null}
          </View>
        </View>,
      ])}
      <View
        accessible
        accessibilityLabel={`${totalLabel ?? t('ui:billing.total')}, ${total}`}
        style={[styles.total, { borderTopColor: colors.ink }, stacked && styles.totalStacked]}
      >
        <Txt style={font(700, 18, 24)}>{totalLabel ?? t('ui:billing.total')}</Txt>
        <Txt style={[font(600, 22, 28), !stacked && { textAlign: 'right' }]}>{total}</Txt>
      </View>
      {rulesDate || onViewRules ? (
        <View style={styles.rules}>
          {rulesDate ? <Txt style={[font(400, 13, 18), { color: colors.inkMuted, flexShrink: 1 }]}>{t('ui:billing.rulesAsOf', { date: rulesDate })}</Txt> : <View />}
          {onViewRules ? <TextButton label={t('ui:billing.viewRules')} onPress={onViewRules} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** 1 px dashed rule (Android draws no dashed single-side border: it is the top edge of a clipped dashed box). */
function DashedRule({ color }: { color: string }) {
  return (
    <View style={{ height: 1, overflow: 'hidden' }}>
      <View style={{ height: 3, borderWidth: 1, borderStyle: 'dashed', borderColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10 },
  ic: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, gap: 2 },
  bodyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  words: { flex: 1, minWidth: 0 },
  valueRight: { textAlign: 'right' },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, borderTopWidth: 2, marginTop: 6, paddingTop: 12 },
  totalStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  rules: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4, flexWrap: 'wrap' },
});
