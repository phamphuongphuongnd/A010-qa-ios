import { Children, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { t } from '@/i18n';
import { font, useTheme } from '@/theme';

import { Icon } from './Icon';
import { TextButton } from './Button';
import { Txt } from './Txt';

/** Card (tb-card): surface-raised, 1 px line, radius 18, shadow-card, padding 16. `flush` = no padding (lists). */
export function Card({
  children,
  flush,
  onPress,
  accessibilityLabel,
  style,
}: {
  children: ReactNode;
  flush?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radius, shadows, space } = useTheme();
  const look: ViewStyle = {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.lg,
    boxShadow: shadows.card,
    padding: flush ? 0 : space[4],
    overflow: flush ? 'hidden' : undefined,
  };
  if (!onPress) return <View style={[look, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [look, pressed && { backgroundColor: colors.surfaceSunken }, style]}
    >
      {children}
    </Pressable>
  );
}

/** Rows in one flush card, 1 px `line` between them (tb-card.flush + tb-row:first-child). */
export function ListGroup({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <Card flush style={style}>
      {items.map((c, i) => (
        <View key={c.key ?? i} style={i > 0 ? { borderTopWidth: 1, borderTopColor: colors.line } : null}>
          {c}
        </View>
      ))}
    </Card>
  );
}

/**
 * One slice of a long flush Card inside a virtualised list (S-11 Invoices, S-12 / S-15 lines): the card's top edge and
 * corners only on the `first` slice, its bottom edge only on the `last`. A slice that is both looks exactly like
 * `<Card flush>`. Stacked slices look like one card.
 */
export function CardSlice({ children, first, last }: { children: ReactNode; first: boolean; last: boolean }) {
  const { colors, radius, shadows } = useTheme();
  const top = first ? radius.lg : 0;
  const bottom = last ? radius.lg : 0;
  return (
    <View
      style={{
        backgroundColor: colors.surfaceRaised,
        borderColor: colors.line,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderTopWidth: first ? 1 : 0,
        borderBottomWidth: last ? 1 : 0,
        borderTopLeftRadius: top,
        borderTopRightRadius: top,
        borderBottomLeftRadius: bottom,
        borderBottomRightRadius: bottom,
        boxShadow: shadows.card,
        overflow: 'hidden',
      }}
    >
      {children}
    </View>
  );
}

/**
 * One slice of a long ListGroup inside a virtualised list (S-11 Invoices): a `CardSlice` whose rows keep the 1 px line
 * between them, also above a continuing slice — stacked slices look like one ListGroup.
 */
export function ListGroupSlice({ children, first, last }: { children: ReactNode; first: boolean; last: boolean }) {
  const { colors } = useTheme();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <CardSlice first={first} last={last}>
      {items.map((c, i) => (
        <View key={c.key ?? i} style={i > 0 || !first ? { borderTopWidth: 1, borderTopColor: colors.line } : null}>
          {c}
        </View>
      ))}
    </CardSlice>
  );
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** Value on the right, muted ("Net 15", "System"). */
  value?: string;
  /** Anything before the text (an AgencyDot, an icon). */
  left?: ReactNode;
  /** Anything after the value (a Switch, a chip). */
  right?: ReactNode;
  /** Chevron › (default: when pressable and no `right`). */
  chevron?: boolean;
  onPress?: () => void;
  /** Destructive row ("Delete all data"): danger, semibold. */
  danger?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

/**
 * List / settings row (tb-row, tb-setrow): ≥ 56 high, padding 12/16 (10/16 for settings), title 16/22, subtitle 14/20
 * muted, value muted, chevron. The title and value wrap at large text rather than clip.
 */
export function ListRow({
  title,
  subtitle,
  value,
  left,
  right,
  chevron,
  onPress,
  danger,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: ListRowProps) {
  const { colors } = useTheme();
  const showChevron = chevron ?? (!!onPress && !right);
  const body = (
    <>
      {left}
      <View style={styles.grow}>
        <Txt style={[font(danger ? 600 : 500, 16, 22), { color: danger ? colors.danger : colors.ink }]}>{title}</Txt>
        {subtitle ? <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{subtitle}</Txt> : null}
      </View>
      {value ? <Txt style={[font(400, 15, 22), styles.value, { color: colors.inkMuted }]}>{value}</Txt> : null}
      {right}
      {showChevron ? <Icon name="chev-r" size={20} color={colors.inkMuted} /> : null}
    </>
  );
  if (!onPress)
    return (
      <View style={styles.row} accessible={!right} accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint}
      testID={testID}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceSunken }]}
    >
      {body}
    </Pressable>
  );
}

/** Section title (tb-section-h): 17/24 semibold (+ count bubble), optional action on the right ("See all"). */
export function SectionHeader({
  title,
  count,
  countTone = 'warn',
  actionLabel,
  onAction,
}: {
  title: string;
  count?: ReactNode;
  countTone?: 'warn' | 'neutral';
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionH}>
      <View style={styles.sectionTitle}>
        <Txt accessibilityRole="header" variant="headline" style={{ flexShrink: 1 }}>
          {title}
        </Txt>
        {count}
      </View>
      {actionLabel ? <TextButton label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

/** Small group label over a card (tb-grouplabel / tb-daylabel): 13/18 semibold muted ("Upcoming", "Mon, Nov 30"). */
export function GroupLabel({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <View style={styles.groupLabel}>
      <Txt accessibilityRole="header" style={[font(600, 13, 18), { flex: 1 }]} color="inkMuted">
        {label}
      </Txt>
      {right}
    </View>
  );
}

/** Overline label (12/16 uppercase, 0.06 em): table / invoice group headings ("SERVICES"). */
export function Overline({ label }: { label: string }) {
  return (
    <Txt variant="overline" color="inkMuted" accessibilityRole="header">
      {label}
    </Txt>
  );
}

/**
 * Amount on the right of a row (tb-amt): 16/24 semibold, never wraps; `est` adds the small "est." under it (and is read
 * "…, estimated"). Pass an already formatted string ("$120.00").
 */
export function Amount({ value, est, tone, size = 'md' }: { value: string; est?: boolean; tone?: 'alert'; size?: 'md' | 'lg' | 'xl' }) {
  const { colors, type } = useTheme();
  const style = size === 'xl' ? type.amountXl : size === 'lg' ? type.amountLg : type.amount;
  const amount = (
    <Txt numberOfLines={1} style={[style, { color: tone === 'alert' ? colors.statusAlertFg : colors.ink, textAlign: 'right' }, !est && styles.amtText]}>
      {value}
    </Txt>
  );
  // perf3: without "est." the text alone (it is read as its value, like the old wrapper's label) — one view less per row.
  if (!est) return amount;
  return (
    <View style={styles.amt} accessible accessibilityLabel={t('ui:chip.estA11y', { amount: value })}>
      {amount}
      <Txt style={[font(500, 12, 16), { color: colors.inkMuted, textAlign: 'right' }]}>{t('ui:chip.est')}</Txt>
    </View>
  );
}

/** Hairline divider. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[{ height: 1, backgroundColor: colors.line }, style]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 12, paddingHorizontal: 16 },
  grow: { flex: 1, minWidth: 0 },
  value: { flexShrink: 1, textAlign: 'right', maxWidth: '50%' },
  sectionH: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28, gap: 8 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  groupLabel: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, minHeight: 18, gap: 8 },
  amt: { alignItems: 'flex-end', flexShrink: 0 },
  amtText: { flexShrink: 0 },
});

