import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { t } from '@/i18n';
import { font, useTheme } from '@/theme';

import { AgencyDot, AgencyName } from './Agency';
import { Button } from './Button';
import { Amount, Card } from './Card';
import { NowChip, StatusChip, W2Chip, type ChipStatus } from './Chips';
import { jobActionsStacked } from './textLayout';
import { Txt } from './Txt';

export interface JobCardProps {
  agencyName: string;
  /** Agency palette key ('blue' … 'slate'). */
  agencyColor: string;
  /** W-2 source: "W-2" chip after the name. */
  w2?: boolean;
  /** "Tue, Dec 1 · 10:00 AM – 12:00 PM · Community" — formatted by the screen. */
  when: string;
  status: ChipStatus;
  /** Agency job number, shown as "#LKS-55790". */
  jobNumber?: string | null;
  /** Formatted amount ("$120.00") at the top right; `est` = estimate (Upcoming). Hidden when `now`. */
  amount?: string;
  est?: boolean;
  /** Happening right now: "Now" chip at the top right. */
  now?: boolean;
  /** Needs closing: the three quick actions (Complete · Cancelled · No-show). */
  onComplete?: () => void;
  onCancelled?: () => void;
  onNoShow?: () => void;
  /** Opens the job (S-06). */
  onPress?: () => void;
}

/**
 * Job card on Today (mockup Components › Job card): agency dot + name, amount or "Now", time line, status chip + job
 * number, and — for "Needs closing" — the quick actions row (tonal Complete wider, then Cancelled / No-show). The
 * actions stack at large text / narrow phones.
 */
export function JobCard({
  agencyName,
  agencyColor,
  w2,
  when,
  status,
  jobNumber,
  amount,
  est,
  now,
  onComplete,
  onCancelled,
  onNoShow,
  onPress,
}: JobCardProps) {
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const actions = !!(onComplete || onCancelled || onNoShow);
  // B-04: the size rule is a guess — Android 11 at 393 dp / 100 % still broke "Complet|e". When a label really wraps,
  // measured, stack for this width / text size (stacked buttons get the full width, so it cannot flip back and forth).
  const sizeKey = `${width}/${fontScale}`;
  const [wrappedAt, setWrappedAt] = useState<string | null>(null);
  const stacked = jobActionsStacked(width, fontScale) || wrappedAt === sizeKey;
  const onLabelLines = (lines: number) => {
    if (lines > 1) setWrappedAt(sizeKey);
  };
  // perf3: the pressable IS the head column (was Pressable › View) — one view less per card.
  const head = (
    <>
      <View style={styles.top}>
        <AgencyName name={agencyName} color={agencyColor} w2={w2} />
        {now ? <NowChip /> : amount ? <Amount value={amount} est={est} /> : null}
      </View>
      <Txt style={font(400, 15, 22)}>{when}</Txt>
      <View style={styles.meta}>
        <StatusChip status={status} />
        {jobNumber ? <Txt style={[font(400, 13, 18), { color: colors.inkMuted }]}>{`#${jobNumber}`}</Txt> : null}
      </View>
    </>
  );
  return (
    <Card>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={[agencyName, when, t(`ui:status.${status}`), jobNumber ? `#${jobNumber}` : null, amount]
            .filter(Boolean)
            .join(', ')}
          style={({ pressed }) => [styles.job, styles.jobPress, pressed && { backgroundColor: colors.surfaceSunken }]}
        >
          {head}
        </Pressable>
      ) : (
        <View style={styles.job}>{head}</View>
      )}
      {actions ? (
        <View style={[styles.acts, stacked && styles.actsStacked]}>
          {onComplete ? (
            <Button variant="tonal" size="sm" icon="check" label={t('ui:job.complete')} onPress={onComplete} onLabelLines={onLabelLines} block style={!stacked && { flex: 1.2 }} />
          ) : null}
          {onCancelled ? (
            <Button variant="secondary" size="sm" label={t('ui:job.cancelled')} onPress={onCancelled} onLabelLines={onLabelLines} block style={!stacked && { flex: 1 }} />
          ) : null}
          {onNoShow ? (
            <Button variant="secondary" size="sm" label={t('ui:job.noShow')} onPress={onNoShow} onLabelLines={onLabelLines} block style={!stacked && { flex: 1 }} />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

/**
 * Job row in the Jobs list (tb-jobrow, inside a `ListGroup`): dot + name (+ W-2), amount on the right, time line,
 * status chip.
 */
export function JobRow({
  agencyName,
  agencyColor,
  w2,
  when,
  status,
  amount,
  est,
  onPress,
}: Pick<JobCardProps, 'agencyName' | 'agencyColor' | 'w2' | 'when' | 'status' | 'amount' | 'est' | 'onPress'>) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[agencyName, when, t(`ui:status.${status}`), amount].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.jobrow, pressed && { backgroundColor: colors.surfaceSunken }]}
    >
      <View style={styles.jobrowL}>
        <View style={styles.l1}>
          <AgencyDot color={agencyColor} />
          <Txt numberOfLines={1} style={[font(600, 15, 22), { flexShrink: 1 }]}>
            {agencyName}
          </Txt>
          {w2 ? <W2Chip /> : null}
        </View>
        <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{when}</Txt>
        <StatusChip status={status} />
      </View>
      {amount ? <Amount value={amount} est={est} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  job: { gap: 6 },
  jobPress: { margin: -8, padding: 8, borderRadius: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  acts: { flexDirection: 'row', gap: 8, marginTop: 14 },
  actsStacked: { flexDirection: 'column' },
  jobrow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  jobrowL: { flex: 1, minWidth: 0, gap: 4 },
  l1: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
});
