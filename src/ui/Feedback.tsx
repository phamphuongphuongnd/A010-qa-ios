import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { t } from '@/i18n';
import { font, useTheme, type ColorKey } from '@/theme';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

/**
 * Reminder card on Today (tb-banner): round icon, title + detail, one tonal action. "Back up your data · Last backup 34
 * days ago [Back up]", warn: "Sample data is loaded [Remove]".
 */
export function Banner({
  icon,
  title,
  detail,
  actionLabel,
  onAction,
  tone = 'neutral',
}: {
  icon: IconName;
  title: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'neutral' | 'warn';
}) {
  const { colors, radius } = useTheme();
  const warn = tone === 'warn';
  const fg = warn ? colors.statusWarnFg : colors.ink;
  return (
    <View
      style={[
        styles.banner,
        { borderRadius: radius.lg, backgroundColor: warn ? colors.statusWarnBg : colors.surfaceRaised, borderColor: warn ? 'transparent' : colors.line },
      ]}
    >
      <View style={[styles.bannerIc, { backgroundColor: warn ? colors.surfaceRaised : colors.surfaceSunken }]}>
        <Icon name={icon} size={20} color={warn ? colors.statusWarnFg : colors.inkMuted} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }} accessible>
        <Txt style={[font(400, 15, 20), { color: fg }]}>{title}</Txt>
        {detail ? <Txt style={[font(400, 13, 18), { color: warn ? colors.statusWarnFg : colors.inkMuted, marginTop: 2 }]}>{detail}</Txt> : null}
      </View>
      {actionLabel ? <Button variant="tonal" size="sm" label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

export type CalloutTone = 'neutral' | 'warn' | 'alert' | 'brand';
const CALLOUT: Record<CalloutTone, { bg: ColorKey; fg: ColorKey; icon: IconName }> = {
  neutral: { bg: 'surfaceSunken', fg: 'inkMuted', icon: 'lock' },
  warn: { bg: 'statusWarnBg', fg: 'statusWarnFg', icon: 'alert' },
  alert: { bg: 'statusAlertBg', fg: 'statusAlertFg', icon: 'bang' },
  brand: { bg: 'brandSoft', fg: 'onBrandSoft', icon: 'info' },
};

/**
 * Inline message (tb-callout): "Job #LKS-55821 already exists on Dec 2" (warn), "16 days overdue…" (alert), "On sent
 * invoice LKS-100…" (neutral, lock). Text 14/20; `children` may hold bold parts.
 */
export function Callout({ tone = 'neutral', icon, children, style }: { tone?: CalloutTone; icon?: IconName; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, radius } = useTheme();
  const c = CALLOUT[tone];
  return (
    <View style={[styles.callout, { backgroundColor: colors[c.bg], borderRadius: radius.md }, style]} accessible>
      <Icon name={icon ?? c.icon} size={18} strokeWidth={2} color={colors[c.fg]} />
      <Txt style={[font(400, 14, 20), { color: colors[c.fg], flex: 1 }]}>{children}</Txt>
    </View>
  );
}

/**
 * Empty state (tb-empty): optional round illustration (icon in brand-soft), title 20/26, text 15/22 muted (max 290),
 * one action. "No jobs match these filters. [Clear filters]".
 */
export function EmptyState({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  actionVariant = 'secondary',
}: {
  icon?: IconName;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: 'primary' | 'secondary';
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      {icon ? (
        <View style={[styles.emptyArt, { backgroundColor: colors.brandSoft }]}>
          <Icon name={icon} size={56} strokeWidth={1.5} color={colors.onBrandSoft} />
        </View>
      ) : null}
      <Txt accessibilityRole="header" variant="title" align="center">
        {title}
      </Txt>
      {body ? <Txt style={[font(400, 15, 22), { color: colors.inkMuted, textAlign: 'center', maxWidth: 290 }]}>{body}</Txt> : null}
      {actionLabel ? <Button variant={actionVariant} label={actionLabel} onPress={onAction} style={{ alignSelf: 'center' }} /> : null}
    </View>
  );
}

/**
 * Progress bar (tb-progress): 8 high pill on surface-sunken; segments as fractions 0…1 — first brand (1099), second
 * chart-w2 (Reports). Purely visual: pass `accessibilityLabel` with the numbers.
 */
export function ProgressBar({ parts, accessibilityLabel }: { parts: number[]; accessibilityLabel?: string }) {
  const { colors } = useTheme();
  const fills = [colors.brand, colors.chartW2];
  return (
    <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} style={[styles.progress, { backgroundColor: colors.surfaceSunken }]}>
      {parts.map((p, i) => (
        <View key={i} style={{ width: `${Math.max(0, Math.min(1, p)) * 100}%`, backgroundColor: fills[i] ?? colors.brand }} />
      ))}
    </View>
  );
}

/** Figure card (tb-stat): label 13 muted, value 22 semibold, note 12 muted. */
export function StatCard({ label, value, note, style }: { label: string; value: string; note?: string; style?: StyleProp<ViewStyle> }) {
  const { colors, radius } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={[label, value, note].filter(Boolean).join(', ')}
      style={[styles.stat, { backgroundColor: colors.surfaceRaised, borderColor: colors.line, borderRadius: radius.lg }, style]}
    >
      <Txt style={[font(400, 13, 18), { color: colors.inkMuted }]}>{label}</Txt>
      <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={font(600, 22, 28)}>
        {value}
      </Txt>
      {note ? <Txt style={[font(400, 12, 16), { color: colors.inkMuted }]}>{note}</Txt> : null}
    </View>
  );
}

/** Centered footnote (tb-foot). Default text: "Terpbook does math, not tax advice." (Set-aside, Reports, CSV). */
export function Footnote({ children }: { children?: ReactNode }) {
  const { colors } = useTheme();
  return <Txt style={[font(400, 13, 18), { color: colors.inkMuted, textAlign: 'center', paddingTop: 8 }]}>{children ?? t('common:notTaxAdvice')}</Txt>;
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingVertical: 12, paddingLeft: 14, paddingRight: 12, borderWidth: 1 },
  bannerIc: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  callout: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 32, paddingHorizontal: 16 },
  emptyArt: { width: 148, height: 148, borderRadius: 74, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  progress: { height: 8, borderRadius: 999, overflow: 'hidden', flexDirection: 'row' },
  stat: { borderWidth: 1, paddingVertical: 12, paddingHorizontal: 14, gap: 2 },
});
