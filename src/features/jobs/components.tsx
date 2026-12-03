/**
 * Parts used only by the S2 screens (PLAN.md Phase 2: a component one group uses lives in src/features/<group>).
 */
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { EXPENSE_KINDS, formatUsd, type ExpenseInput, type ExpenseKind } from '@/domain';

import type { Agency, W2Source } from '@/db/types';
import { t } from '@/i18n';
import { font, useTheme } from '@/theme';
import {
  AgencyDot,
  Amount,
  B,
  ChoiceChips,
  formCellBasis,
  Icon,
  IconButton,
  ListGroup,
  ListRow,
  LiveTotal,
  MoneyField,
  Sheet,
  StatusChip,
  SwitchRow,
  TextField,
  Txt,
  useInputBox,
  W2Chip,
  type ChipStatus,
} from '@/ui';

import type { LiveParts } from './live';

/** Bar of the S-03 form: ✕ (or ‹ when editing) on the left, centred title (mockup S-03). */
export function FormBar({ title, onClose, icon = 'x' }: { title: string; onClose: () => void; icon?: 'x' | 'chev-l' }) {
  return (
    <View style={styles.bar}>
      <View style={styles.barSide}>
        <IconButton icon={icon} accessibilityLabel={icon === 'x' ? t('ui:sheet.close') : t('ui:nav.back')} onPress={onClose} />
      </View>
      <Txt accessibilityRole="header" numberOfLines={2} variant="headline" align="center" style={{ flex: 1 }}>
        {title}
      </Txt>
      <View style={styles.barSide} />
    </View>
  );
}

/** Two cells side by side that wrap under each other at large text (Start / End, Actual start / end). */
export function TwoCol({ children }: { children: ReactNode }) {
  const { fontScale } = useWindowDimensions();
  const basis = formCellBasis(fontScale);
  return (
    <View style={styles.twoCol}>
      {Array.isArray(children)
        ? children.map((c, i) => (
            <View key={i} style={{ flexGrow: 1, flexBasis: basis }}>
              {c}
            </View>
          ))
        : children}
    </View>
  );
}

/** The live result box from `LiveParts`. */
export function LiveBox({ parts }: { parts: LiveParts | null }) {
  if (!parts) {
    return <LiveTotal value="—">{t('jobs:live.none')}</LiveTotal>;
  }
  return (
    <LiveTotal value={formatUsd(parts.totalCents)} muted={parts.muted}>
      {parts.lead}
      {parts.lead && parts.bold ? ' ' : ''}
      {parts.bold ? <B>{parts.bold}</B> : null}
      {parts.tail ? `\n${parts.tail}` : ''}
    </LiveTotal>
  );
}

export type PayerOption = { key: string; kind: 'agency' | 'w2'; id: number; name: string; color: string };

export function payerOptions(agencies: Agency[], w2: W2Source[]): PayerOption[] {
  return [
    ...agencies.map((a) => ({ key: `a${a.id}`, kind: 'agency' as const, id: a.id, name: a.name, color: a.color })),
    ...w2.map((w) => ({ key: `w${w.id}`, kind: 'w2' as const, id: w.id, name: w.name, color: w.color })),
  ];
}

/** "Agency or employer" chooser (sheet): agencies, then W-2 employers; "Add agency" at the end. */
export function PayerSheet({
  visible,
  options,
  selected,
  onSelect,
  onClose,
  onAddAgency,
}: {
  visible: boolean;
  options: PayerOption[];
  selected: string | null;
  onSelect: (o: PayerOption) => void;
  onClose: () => void;
  onAddAgency: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('jobs:s03.payer')}>
      <ListGroup>
        {options.map((o) => (
          <ListRow
            key={o.key}
            title={o.name}
            left={<AgencyDot color={o.color} />}
            right={
              <View style={styles.rowRight}>
                {o.kind === 'w2' ? <W2Chip /> : null}
                {o.key === selected ? <Icon name="check" size={20} color={colors.brand} /> : null}
              </View>
            }
            accessibilityLabel={[o.name, o.kind === 'w2' ? t('ui:chip.w2') : null, o.key === selected ? t('jobs:a11y.selected') : null]
              .filter(Boolean)
              .join(', ')}
            onPress={() => onSelect(o)}
          />
        ))}
        <ListRow title={t('jobs:s03.addAgency')} left={<Icon name="plus" size={20} color={colors.brand} />} onPress={onAddAgency} />
      </ListGroup>
    </Sheet>
  );
}

/** Editable expense while the S-04a sheet / S-03 inline sheet is open. */
export interface ExpenseDraft {
  kind: ExpenseKind;
  amountCents: number | null;
  reimbursable: boolean;
  note: string;
}

export const EXPENSE_NOTE_MAX = 80;

export function expenseDraft(e: ExpenseInput | null, reimburseDefault: (k: ExpenseKind) => boolean): ExpenseDraft {
  if (e) return { kind: e.kind, amountCents: e.amountCents, reimbursable: e.reimbursable, note: e.note ?? '' };
  return { kind: 'parking', amountCents: null, reimbursable: reimburseDefault('parking'), note: '' };
}

export function expenseInput(d: ExpenseDraft): ExpenseInput {
  const note = d.note.trim().slice(0, EXPENSE_NOTE_MAX);
  return { kind: d.kind, amountCents: d.amountCents ?? 0, reimbursable: d.reimbursable, ...(note ? { note } : {}) };
}

/** S-04a fields: Type chips · Amount · Agency reimburses · Note (product.md S-04a). */
export function ExpenseFields({
  draft,
  onChange,
  agencyShort,
  w2,
  reimburseDefault,
  amountError,
}: {
  draft: ExpenseDraft;
  onChange: (d: ExpenseDraft) => void;
  agencyShort: string;
  w2: boolean;
  reimburseDefault: (k: ExpenseKind) => boolean;
  amountError?: string | null;
}) {
  const { colors, radius } = useTheme();
  const byDefault = draft.reimbursable && reimburseDefault(draft.kind) && (draft.kind === 'parking' || draft.kind === 'tolls');
  const sub = !draft.reimbursable
    ? t('jobs:s04a.reimburseOff')
    : byDefault
      ? t('jobs:s04a.reimburseDefault', { agency: agencyShort })
      : t('jobs:s04a.reimburseOn');
  return (
    <>
      <View style={{ gap: 6 }}>
        <Txt variant="label">{t('jobs:s04a.type')}</Txt>
        <ChoiceChips
          accessibilityLabel={t('jobs:s04a.type')}
          options={EXPENSE_KINDS.map((k) => ({ value: k, label: t(`jobs:expenseKinds.${k}`) }))}
          value={draft.kind}
          onChange={(kind) => {
            // A new kind takes the profile default only while the user hasn't flipped the switch for this expense.
            const followDefault = draft.reimbursable === reimburseDefault(draft.kind);
            onChange({ ...draft, kind, reimbursable: followDefault ? reimburseDefault(kind) : draft.reimbursable });
          }}
        />
      </View>
      <MoneyField
        label={t('jobs:s04a.amount')}
        cents={draft.amountCents}
        onChangeCents={(amountCents) => onChange({ ...draft, amountCents })}
        error={amountError}
      />
      {!w2 ? (
        <View style={[styles.cardBox, { borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised }]}>
          <SwitchRow
            title={t('jobs:s04a.reimburses')}
            subtitle={sub}
            value={draft.reimbursable}
            onChange={(reimbursable) => onChange({ ...draft, reimbursable })}
          />
        </View>
      ) : null}
      <TextField
        label={t('jobs:fields.note')}
        optional
        value={draft.note}
        onChangeText={(note) => onChange({ ...draft, note })}
        maxLength={EXPENSE_NOTE_MAX}
        placeholder={t('jobs:s04a.notePlaceholder')}
        privacy
      />
    </>
  );
}

/** Expense list inside a form: one row each (tap = edit) and "Add expense". */
export function ExpenseList({
  expenses,
  onOpen,
  onAdd,
  disabled,
}: {
  expenses: ExpenseInput[];
  onOpen: (index: number) => void;
  onAdd: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label">{t('jobs:fields.expenses')}</Txt>
      <View style={[styles.cardBox, { borderColor: colors.line, backgroundColor: colors.surfaceRaised }]}>
        <ListGroup>
          {expenses.map((e, i) => (
            <ListRow
              key={i}
              title={t(`jobs:expenseKinds.${e.kind}`)}
              subtitle={e.reimbursable ? t('jobs:expense.reimbursed') : t('jobs:expense.notReimbursed')}
              left={<Icon name="note" size={20} color={colors.inkMuted} />}
              right={<Amount value={formatUsd(e.amountCents)} />}
              onPress={disabled ? undefined : () => onOpen(i)}
            />
          ))}
          {!disabled ? <ListRow title={t('jobs:expense.add')} left={<Icon name="plus" size={20} color={colors.brand} />} onPress={onAdd} chevron={false} /> : null}
        </ListGroup>
      </View>
    </View>
  );
}

/**
 * Jobs list row (tb-jobrow in S-07): dot + name (+ W-2), amount right ("est." / "—"), time line, status chip + job #.
 * The kit's JobRow has no job number; S-07 shows it (mockup).
 */
export function JobListRow({
  agencyName,
  agencyColor,
  w2,
  when,
  status,
  jobNumber,
  amount,
  est,
  onPress,
  accessibilityActions,
  onAccessibilityAction,
  style,
}: {
  agencyName: string;
  agencyColor: string;
  w2?: boolean;
  when: string;
  status: ChipStatus;
  jobNumber?: string | null;
  amount: string;
  est?: boolean;
  onPress: () => void;
  accessibilityActions?: { name: string; label: string }[];
  onAccessibilityAction?: (name: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[agencyName, w2 ? t('ui:chip.w2') : null, when, t(`ui:status.${status}`), jobNumber ? `#${jobNumber}` : null, est ? t('ui:chip.estA11y', { amount }) : amount]
        .filter(Boolean)
        .join(', ')}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={(e) => onAccessibilityAction?.(e.nativeEvent.actionName)}
      style={({ pressed }) => [styles.jobrow, { backgroundColor: pressed ? colors.surfaceSunken : colors.surfaceRaised }, style]}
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
        <View style={styles.l1}>
          <StatusChip status={status} />
          {jobNumber ? <Txt style={[font(400, 13, 18), { color: colors.inkMuted }]}>{`#${jobNumber}`}</Txt> : null}
        </View>
      </View>
      <Amount value={amount} est={est} />
    </Pressable>
  );
}

/** Outlined box for setting rows inside a form (tb-card flush). */
export function FormCard({ children }: { children: ReactNode }) {
  const { colors, radius } = useTheme();
  return <View style={[styles.cardBox, { borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised }]}>{children}</View>;
}

/** Small muted line with an icon (privacy, "Last time at …: 12 mi"). */
export function HintLine({ icon, children }: { icon: 'info' | 'shield' | 'car' | 'pin'; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.hint}>
      <Icon name={icon} size={16} color={colors.inkMuted} />
      <Txt style={[font(400, 13, 18), { color: colors.inkMuted, flex: 1 }]}>{children}</Txt>
    </View>
  );
}

/** S-07 "Search job #" box (no label above it, mockup): search icon, clear ✕ while there is text. */
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const box = useInputBox(focused, false, false);
  return (
    <View style={box}>
      <Icon name="search" size={20} color={colors.inkMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="search"
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.brand}
        cursorColor={colors.brand}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[font(400, 17, 24), styles.searchInput, { color: colors.ink }]}
      />
      {value ? <IconButton icon="x" accessibilityLabel={t('jobs:s07.clearSearch')} onPress={() => onChange('')} /> : null}
    </View>
  );
}

export function PressableText({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.textBtn}>
      <Txt style={[font(600, 15, 20), { color: colors.brand }]}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 4 },
  barSide: { width: 48 },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardBox: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  jobrow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  jobrowL: { flex: 1, minWidth: 0, gap: 4 },
  l1: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  searchInput: { flex: 1, minHeight: 48, paddingVertical: 12, paddingHorizontal: 0 },
  textBtn: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
});
