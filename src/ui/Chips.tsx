import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { t } from '@/i18n';
import { font, useTheme, type ColorKey } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

/**
 * Every status of product.md §5.0 (job, invoice, reconciliation period). Invoice / period values are the same strings
 * as `InvoiceStatus` / `ReconStatus` of src/domain/periods, so `<StatusChip status={invoiceStatus(…)} />` just works.
 */
export const CHIP_STATUSES = [
  // Job
  'upcoming',
  'needs_closing',
  'completed',
  'cancelled_billable',
  'cancelled_unbilled',
  'no_show',
  // Invoice
  'draft',
  'ready_to_send',
  'sent',
  'partially_paid',
  'paid',
  'overdue',
  'closed_short',
  // Portal agency / reconciliation period
  'portal',
  'open',
  'ready_to_submit',
  'submitted',
] as const;
export type ChipStatus = (typeof CHIP_STATUSES)[number];

export type ChipTone = 'upcoming' | 'draft' | 'warn' | 'paid' | 'alert' | 'sent' | 'portal';

/** Status → tone + icon (design system README › Biểu tượng: each status has a fixed icon). */
export const STATUS_LOOK: Record<ChipStatus, { tone: ChipTone; icon: IconName }> = {
  upcoming: { tone: 'upcoming', icon: 'clock' },
  needs_closing: { tone: 'warn', icon: 'bang' },
  completed: { tone: 'paid', icon: 'check' },
  cancelled_billable: { tone: 'alert', icon: 'xdollar' },
  cancelled_unbilled: { tone: 'draft', icon: 'x' },
  no_show: { tone: 'alert', icon: 'noshow' },
  draft: { tone: 'draft', icon: 'pencil' },
  ready_to_send: { tone: 'warn', icon: 'send' },
  sent: { tone: 'sent', icon: 'mail' },
  partially_paid: { tone: 'warn', icon: 'half' },
  paid: { tone: 'paid', icon: 'check' },
  overdue: { tone: 'alert', icon: 'bang' },
  closed_short: { tone: 'alert', icon: 'neq' },
  portal: { tone: 'portal', icon: 'portal' },
  open: { tone: 'draft', icon: 'pencil' },
  ready_to_submit: { tone: 'warn', icon: 'send' },
  submitted: { tone: 'sent', icon: 'mail' },
};

/** Tone → [background, text/icon] colour tokens (every pair ≥ 4.5:1, tested in both themes). */
export const TONE_COLORS: Record<ChipTone, [ColorKey, ColorKey]> = {
  upcoming: ['brandSoft', 'onBrandSoft'],
  draft: ['statusDraftBg', 'statusDraftFg'],
  warn: ['statusWarnBg', 'statusWarnFg'],
  paid: ['statusPaidBg', 'statusPaidFg'],
  alert: ['statusAlertBg', 'statusAlertFg'],
  sent: ['statusSentBg', 'statusSentFg'],
  portal: ['statusPortalBg', 'statusPortalFg'],
};

export function statusLabel(status: ChipStatus): string {
  return t(`ui:status.${status}`);
}

/**
 * Status chip (tb-chip): always icon + words, never colour alone. 26 high pill, 13/16 semibold, 15 px icon at 2.2.
 * `label` overrides the words (e.g. "Late cancel" variants) but keeps the status's icon and colours.
 */
export function StatusChip({ status, label, style }: { status: ChipStatus; label?: string; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const look = STATUS_LOOK[status];
  const [bg, fg] = TONE_COLORS[look.tone];
  return (
    <View style={[styles.chip, { backgroundColor: colors[bg] }, style]} accessible accessibilityRole="text">
      <Icon name={look.icon} size={15} strokeWidth={2.2} color={colors[fg]} />
      <Txt style={[font(600, 13, 16), { color: colors[fg], flexShrink: 1 }]}>{label ?? statusLabel(status)}</Txt>
    </View>
  );
}

/** "Now" (a job happening right now): solid brand pill. */
export function NowChip() {
  const { colors } = useTheme();
  return (
    <View style={[styles.chip, styles.now, { backgroundColor: colors.brand }]}>
      <Txt style={[font(600, 13, 16), { color: colors.onBrand }]}>{t('ui:chip.now')}</Txt>
    </View>
  );
}

/** "W-2" outline chip beside a W-2 employer's name. */
export function W2Chip() {
  const { colors } = useTheme();
  return (
    <View style={[styles.w2, { backgroundColor: colors.surfaceRaised, borderColor: colors.lineStrong }]}>
      <Txt style={[font(600, 12, 16), { color: colors.inkMuted }]}>{t('ui:chip.w2')}</Txt>
    </View>
  );
}

/** Small square tag on invoice lines ("Minimum applied", warn: "Late cancel 100%"). */
export function Tag({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'warn' }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: tone === 'warn' ? colors.statusWarnBg : colors.surfaceSunken }]}>
      <Txt style={[font(500, 12, 16), { color: tone === 'warn' ? colors.statusWarnFg : colors.inkMuted }]}>{label}</Txt>
    </View>
  );
}

/** Count bubble beside a section title ("Needs closing  2"): amber, or neutral. */
export function CountBadge({ count, tone = 'warn' }: { count: number; tone?: 'warn' | 'neutral' }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.count, { backgroundColor: tone === 'warn' ? colors.statusWarnBg : colors.surfaceSunken }]}>
      <Txt style={[font(700, 13, 16), { color: tone === 'warn' ? colors.statusWarnFg : colors.inkMuted }]}>{count}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    minHeight: 26,
    paddingVertical: 4,
    paddingLeft: 7,
    paddingRight: 10,
    borderRadius: 999,
  },
  now: { paddingLeft: 9, paddingRight: 9 },
  w2: { minHeight: 22, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, justifyContent: 'center', alignSelf: 'center' },
  tag: { minHeight: 22, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, justifyContent: 'center', alignSelf: 'flex-start' },
  count: { minWidth: 24, minHeight: 22, paddingHorizontal: 7, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
});
