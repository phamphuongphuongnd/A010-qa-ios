import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { t } from '@/i18n';
import { font, useTheme } from '@/theme';

import { AgencyName } from './Agency';
import { Amount } from './Card';
import { StatusChip, Tag, type ChipStatus } from './Chips';
import { Icon, type IconName } from './Icon';
import { amountRowStacked, formCellBasis } from './textLayout';
import { Txt } from './Txt';

/**
 * Invoice row on S-11 (tb-invrow, inside a `ListGroup`): "MLLS-6 · Oct 2026" + amount; status chip + a note
 * ("16 days overdue" in alert colour, "4 jobs").
 */
export function InvoiceRow({
  title,
  amount,
  status,
  note,
  noteTone,
  divider,
  onPress,
}: {
  title: string;
  /** 1 px `line` on top (a row under another inside a card slice — instead of a wrapper view per row, perf3). */
  divider?: boolean;
  /** Formatted ("$637.50"). */
  amount: string;
  status: ChipStatus;
  note?: string;
  /** 'alert' for overdue / short notes. */
  noteTone?: 'alert';
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const stacked = amountRowStacked(useWindowDimensions().fontScale);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, amount, t(`ui:status.${status}`), note].filter(Boolean).join(', ')}
      style={({ pressed }) => [
        styles.row,
        stacked && styles.rowStacked,
        divider && { borderTopWidth: 1, borderTopColor: colors.line },
        pressed && { backgroundColor: colors.surfaceSunken },
      ]}
    >
      <View style={stacked ? styles.leftStacked : styles.left}>
        <Txt style={font(600, 16, 22)}>{title}</Txt>
        <View style={styles.s}>
          <StatusChip status={status} />
          {note ? (
            <Txt
              style={[
                font(noteTone === 'alert' ? 600 : 400, 14, 20),
                { color: noteTone === 'alert' ? colors.statusAlertFg : colors.inkMuted, flexShrink: 1 },
              ]}
            >
              {note}
            </Txt>
          ) : null}
        </View>
      </View>
      <Amount value={amount} />
    </Pressable>
  );
}

/** Agency heading over its invoices (tb-agencyhead). */
export function AgencyHeader({ name, color, right }: { name: string; color: string; right?: ReactNode }) {
  return (
    <View style={styles.agencyHead} accessibilityRole="header">
      <AgencyName name={name} color={color} />
      {right}
    </View>
  );
}

export interface StripCell {
  label: string;
  value: string;
  icon?: IconName;
  tone?: 'alert';
}

/** Two-figure strip on S-11 (tb-strip): "Outstanding $1,056.00 | ! Overdue $637.50". Cells stack at large text. */
export function SummaryStrip({ cells }: { cells: [StripCell, StripCell] }) {
  const { colors, radius } = useTheme();
  // A cell asks for more width at large text, so "Outstanding" wraps the cells under each other, not mid-word (B6).
  const basis = formCellBasis(useWindowDimensions().fontScale);
  return (
    <View style={[styles.strip, { backgroundColor: colors.surfaceRaised, borderColor: colors.line, borderRadius: radius.lg }]}>
      {cells.map((c, i) => {
        const fg = c.tone === 'alert' ? colors.statusAlertFg : colors.ink;
        return (
          <View
            key={c.label}
            accessible
            accessibilityLabel={`${c.label}, ${c.value}`}
            style={[styles.cell, { flexBasis: basis }, i > 0 && { borderLeftWidth: 1, borderLeftColor: colors.line }]}
          >
            <View style={styles.k}>
              {c.icon ? <Icon name={c.icon} size={16} strokeWidth={2} color={c.tone === 'alert' ? colors.statusAlertFg : colors.inkMuted} /> : null}
              <Txt style={[font(400, 13, 18), { color: colors.inkMuted }]}>{c.label}</Txt>
            </View>
            <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[font(600, 22, 28), { color: fg }]}>
              {c.value}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

/** Band heading a group of invoice lines (tb-linegroup): "SERVICES  $240.00" on surface-sunken. */
export function LineGroup({ label, amount }: { label: string; amount?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.lineGroup, { backgroundColor: colors.surfaceSunken }]} accessibilityRole="header">
      <Txt variant="overline" color="inkMuted" style={{ flexShrink: 1 }}>
        {label}
      </Txt>
      {amount ? (
        <Txt variant="overline" color="inkMuted">
          {amount}
        </Txt>
      ) : null}
    </View>
  );
}

/**
 * One invoice line (tb-line): "Nov 17 · Medical" + amount; "#LKS-55612 · 2.0 h × $60.00"; tags ("Minimum applied",
 * warn "No-show"); the line note in italics. Follows a `LineGroup` inside a flush card, separated by `line`.
 */
export function InvoiceLine({
  title,
  kind,
  detail,
  amount,
  tags,
  note,
  first,
  onPress,
  portal,
}: {
  /** "Nov 17". */
  title: string;
  /** "Medical" (shown "· Medical", muted). */
  kind?: string;
  detail?: string;
  amount: string;
  tags?: { label: string; tone?: 'neutral' | 'warn' }[];
  note?: string;
  /** First line under a LineGroup: no top border. */
  first?: boolean;
  onPress?: () => void;
  /** S-15: whether the job was typed into the agency's portal (check icon + text, never colour only). */
  portal?: { entered: boolean; label: string };
}) {
  const { colors } = useTheme();
  // B-06: from 150 % text the amount goes under the texts, which then get the whole width ("#LKS-136 / 85" split otherwise).
  const stacked = amountRowStacked(useWindowDimensions().fontScale);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.line,
        !first && { borderTopWidth: 1, borderTopColor: colors.line },
        pressed && { backgroundColor: colors.surfaceSunken },
      ]}
    >
      <View style={[styles.lineTop, stacked && { flexDirection: 'column', gap: 4 }]}>
        <View style={[styles.left, stacked && { alignSelf: 'stretch', flex: 0 }]}>
          <Txt style={font(600, 15, 22)}>
            {title}
            {kind ? <Txt style={[font(400, 15, 22), { color: colors.inkMuted }]}>{` · ${kind}`}</Txt> : null}
          </Txt>
          {detail ? <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{detail}</Txt> : null}
        </View>
        <Txt numberOfLines={1} style={[font(600, 16, 24), { textAlign: stacked ? 'left' : 'right' }]}>
          {amount}
        </Txt>
      </View>
      {tags?.length ? (
        <View style={styles.tags}>
          {tags.map((g) => (
            <Tag key={g.label} label={g.label} tone={g.tone} />
          ))}
        </View>
      ) : null}
      {portal ? (
        <View style={styles.note} accessible accessibilityLabel={portal.label}>
          <Icon name={portal.entered ? 'check' : 'clock'} size={16} color={portal.entered ? colors.statusPaidFg : colors.inkMuted} />
          <Txt style={[font(portal.entered ? 600 : 400, 14, 20), { color: portal.entered ? colors.statusPaidFg : colors.inkMuted, flex: 1 }]}>{portal.label}</Txt>
        </View>
      ) : null}
      {note ? (
        <View style={styles.note}>
          <Icon name="note" size={16} color={colors.inkMuted} />
          <Txt style={[font(400, 14, 20), { color: colors.inkMuted, fontStyle: 'italic', flex: 1 }]}>{note}</Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Totals row under the lines (tb-totalrow): label left, value right; `big` for the grand total. */
export function TotalRow({ left, right, big }: { left: string; right: string; big?: boolean }) {
  const { colors } = useTheme();
  const f = big ? font(600, 18, 24) : font(600, 16, 22);
  return (
    <View style={[styles.total, { borderTopColor: colors.line }]} accessible accessibilityLabel={`${left}, ${right}`}>
      <Txt style={[f, { flexShrink: 1 }]}>{left}</Txt>
      <Txt style={[f, { textAlign: 'right', flexShrink: 1 }]}>{right}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  left: { flex: 1, minWidth: 0, gap: 4 },
  rowStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 6 },
  leftStacked: { alignSelf: 'stretch', gap: 4 },
  s: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  agencyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, gap: 8 },
  strip: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, overflow: 'hidden' },
  cell: { flexGrow: 1, flexBasis: 140, paddingVertical: 12, paddingHorizontal: 16, gap: 2 },
  k: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lineGroup: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 8, rowGap: 2, paddingTop: 14, paddingBottom: 6, paddingHorizontal: 16 },
  line: { paddingVertical: 12, paddingHorizontal: 16, gap: 4 },
  lineTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tags: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 },
  note: { flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'flex-start' },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: 1 },
});
