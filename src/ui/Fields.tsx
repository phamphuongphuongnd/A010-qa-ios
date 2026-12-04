import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { formatClock, formatDayDate } from '@/domain';
import { t } from '@/i18n';
import { font, useTheme } from '@/theme';

import { TextButton } from './Button';
import { AnyIcon, Icon, type IconName, type IconSource } from './Icon';
import {
  cleanMilesTyping,
  cleanMoneyTyping,
  editMoneyField,
  formatMilesField,
  formatMoneyField,
  parseMiles,
  parseMoney,
  snapToStep,
} from './numberInput';
import { Txt } from './Txt';

/** Forced look for the gallery; in the app focus comes from the input and error from `error`. */
export type FieldState = 'default' | 'focus' | 'error' | 'disabled';

interface ShellProps {
  label: string;
  /** "Optional" on the right of the label (design: optional fields say so; required ones don't). */
  optional?: boolean;
  /** Help line under the field (13/18 muted), with an optional icon. */
  help?: string;
  helpIcon?: IconName;
  /** Error line (danger, icon, announced). Wins over help. */
  error?: string | null;
  /** Right side of the line under the field (character counter). */
  under?: ReactNode;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** tb-field: label 14/20 (+ "Optional"), the control, then help or error. */
export function FieldShell({ label, optional, help, helpIcon, error, under, style, children }: ShellProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.field, style]}>
      <View style={styles.lbl} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Txt variant="label" style={{ flexShrink: 1 }}>
          {label}
        </Txt>
        {optional ? <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{t('ui:field.optional')}</Txt> : null}
      </View>
      {children}
      {error || help || under ? (
        <View style={styles.underRow}>
          {error ? (
            <View style={styles.msg} accessibilityLiveRegion="polite">
              <Icon name="alert" size={16} strokeWidth={2} color={colors.danger} />
              <Txt style={[font(600, 13, 18), { color: colors.danger, flex: 1 }]}>{error}</Txt>
            </View>
          ) : help ? (
            <View style={styles.msg} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {helpIcon ? <Icon name={helpIcon} size={16} color={colors.inkMuted} /> : null}
              <Txt style={[font(400, 13, 18), { color: colors.inkMuted, flex: 1 }]}>{help}</Txt>
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {under}
        </View>
      ) : null}
    </View>
  );
}

/** tb-input box: 52 high, radius 14, surface-raised, 1 px line-strong; focus 2 px brand; error 2 px danger. */
export function useInputBox(focused: boolean, error: boolean, disabled: boolean, multiline?: boolean): ViewStyle {
  const { colors, radius, size } = useTheme();
  const thick = error || focused;
  return {
    minHeight: multiline ? 88 : size.input,
    borderRadius: radius.md,
    backgroundColor: disabled ? colors.surfaceSunken : colors.surfaceRaised,
    borderWidth: thick ? 2 : 1,
    borderColor: error ? colors.danger : focused ? colors.brand : colors.lineStrong,
    // Keep the text still when the border thickens.
    paddingHorizontal: thick ? 13 : 14,
    flexDirection: 'row',
    alignItems: multiline ? 'flex-start' : 'center',
    gap: 8,
  };
}

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'editable'> {
  label: string;
  optional?: boolean;
  help?: string;
  helpIcon?: IconName;
  error?: string | null;
  /** "$" before the value (muted, medium). */
  prefix?: string;
  /** "mi", "%" after the value (muted 15). */
  suffix?: string;
  /** Icon before the value (pin for Location). */
  leadingIcon?: IconSource;
  /**
   * Location / Note fields: show the privacy line "Keep it general — no consumer names or health details." under the
   * field (design system README › Content). Overrides `help`.
   */
  privacy?: boolean;
  /** With `maxLength`: "12 / 200" counter on the right under the field. */
  showCount?: boolean;
  disabled?: boolean;
  state?: FieldState;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  style?: StyleProp<ViewStyle>;
}

/**
 * iOS QA iOS-07: the iOS number / decimal pads have no Return key, so a field using one (Miles, Amount, %) could not be
 * closed, and at Accessibility XL the sheet's Save button stayed under the pad. A "Done" bar above the pad closes it.
 */
export const DONE_BAR_ID = 'terpbook-done-bar';
export const needsDoneBar = (keyboardType: TextInputProps['keyboardType'], os: string = Platform.OS) =>
  os === 'ios' && (keyboardType === 'decimal-pad' || keyboardType === 'number-pad' || keyboardType === 'numeric' || keyboardType === 'phone-pad');

function DoneBar() {
  const { colors } = useTheme();
  return (
    <InputAccessoryView nativeID={DONE_BAR_ID}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 8, backgroundColor: colors.surfaceRaised, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }}>
        <TextButton label={t('common:actions.done')} onPress={() => Keyboard.dismiss()} />
      </View>
    </InputAccessoryView>
  );
}

/** Text field (mockup Components › Form controls). Multiline = note box (88 high). */
export function TextField({
  label,
  optional,
  help,
  helpIcon,
  error,
  prefix,
  suffix,
  leadingIcon,
  privacy,
  showCount,
  disabled,
  state,
  multiline,
  ref,
  style,
  onFocus,
  onBlur,
  ...input
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const isError = !!error || state === 'error';
  const isDisabled = disabled || state === 'disabled';
  const box = useInputBox(focused || state === 'focus', isError, !!isDisabled, multiline);
  const count = (input.value ?? '').length;
  const max = input.maxLength;
  const helpText = privacy ? t('ui:field.privacy') : help;
  const a11yName = optional ? `${label}, ${t('ui:field.optional')}` : label;
  return (
    <FieldShell
      label={label}
      optional={optional}
      help={helpText}
      helpIcon={privacy ? 'shield' : helpIcon}
      error={error}
      style={style}
      under={
        showCount && max ? (
          <Txt
            accessibilityLabel={t('ui:field.countA11y', { count, max })}
            style={[font(400, 13, 18), { color: count >= max ? colors.danger : colors.inkMuted }]}
          >
            {t('ui:field.count', { count, max })}
          </Txt>
        ) : undefined
      }
    >
      <View style={box}>
        {leadingIcon ? (
          <View style={multiline ? { paddingTop: 13 } : null}>
            <AnyIcon icon={leadingIcon} size={20} color={colors.inkMuted} />
          </View>
        ) : null}
        {prefix ? <Txt style={[font(500, 17, 24), { color: colors.inkMuted }]}>{prefix}</Txt> : null}
        {needsDoneBar(input.keyboardType) && focused ? <DoneBar /> : null}
        <TextInput
          ref={ref}
          {...input}
          inputAccessoryViewID={needsDoneBar(input.keyboardType) ? DONE_BAR_ID : input.inputAccessoryViewID}
          multiline={multiline}
          editable={!isDisabled}
          accessibilityLabel={input.accessibilityLabel ?? a11yName}
          accessibilityHint={error ?? helpText}
          accessibilityState={{ disabled: !!isDisabled }}
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.brand}
          cursorColor={colors.brand}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            multiline ? font(400, 16, 22) : font(400, 17, 24),
            styles.input,
            { color: isDisabled ? colors.inkMuted : colors.ink },
            multiline && styles.multi,
          ]}
        />
        {suffix ? <Txt style={[font(400, 15, 22), { color: colors.inkMuted }]}>{suffix}</Txt> : null}
      </View>
    </FieldShell>
  );
}

export interface MoneyFieldProps extends Omit<TextFieldProps, 'value' | 'onChangeText' | 'keyboardType' | 'prefix'> {
  /** Integer cents (null = empty). */
  cents: number | null;
  onChangeCents: (cents: number | null) => void;
}

/**
 * USD amount in integer cents: number keyboard, "$" fixed left, 2 decimals; "1,650.00" when not focused, the bare
 * number while editing. Commits on every valid keystroke (A008 B-165: never only on blur). iOS: no returnKeyType on
 * number pads (fact ios-keypad-bar-and-fontscale).
 */
export function MoneyField({ cents, onChangeCents, error, onFocus, onBlur, returnKeyType, ...rest }: MoneyFieldProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  return (
    <TextField
      {...rest}
      prefix="$"
      keyboardType="decimal-pad"
      inputMode="decimal"
      returnKeyType={Platform.OS === 'ios' ? undefined : returnKeyType}
      value={editing ?? formatMoneyField(cents)}
      error={error ?? bad}
      onFocus={(e) => {
        setEditing(editMoneyField(cents));
        onFocus?.(e);
      }}
      onChangeText={(s) => {
        const clean = cleanMoneyTyping(s);
        setEditing(clean);
        const p = parseMoney(clean);
        setBad(p.error === 'tooLarge' ? t('ui:money.tooLarge') : p.error ? t('ui:money.invalid') : null);
        if (!p.error) onChangeCents(p.cents);
      }}
      onBlur={(e) => {
        setEditing(null);
        onBlur?.(e);
      }}
    />
  );
}

export interface MilesFieldProps extends Omit<TextFieldProps, 'value' | 'onChangeText' | 'keyboardType' | 'suffix'> {
  /** Tenths of a mile (125 = 12.5 mi; null = empty). */
  tenths: number | null;
  onChangeTenths: (tenths: number | null) => void;
}

/** Miles with one decimal, stored as tenths; "mi" suffix. */
export function MilesField({ tenths, onChangeTenths, error, onFocus, onBlur, returnKeyType, ...rest }: MilesFieldProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  return (
    <TextField
      {...rest}
      suffix={t('ui:miles.unit')}
      keyboardType="decimal-pad"
      inputMode="decimal"
      returnKeyType={Platform.OS === 'ios' ? undefined : returnKeyType}
      value={editing ?? formatMilesField(tenths)}
      error={error ?? bad}
      onFocus={(e) => {
        setEditing(formatMilesField(tenths));
        onFocus?.(e);
      }}
      onChangeText={(s) => {
        const clean = cleanMilesTyping(s);
        setEditing(clean);
        const p = parseMiles(clean);
        setBad(p.error === 'tooLarge' ? t('ui:miles.tooLarge') : p.error ? t('ui:miles.invalid') : null);
        if (!p.error) onChangeTenths(p.tenths);
      }}
      onBlur={(e) => {
        setEditing(null);
        onBlur?.(e);
      }}
    />
  );
}

interface PickerFieldBase {
  label: string;
  optional?: boolean;
  help?: string;
  error?: string | null;
  placeholder?: string;
  disabled?: boolean;
  state?: FieldState;
  style?: StyleProp<ViewStyle>;
}

/** The tappable box shared by date / time / select fields. */
function PickerBox({
  label,
  optional,
  help,
  error,
  disabled,
  state,
  style,
  open,
  active,
  text,
  empty,
  a11yValue,
  hint,
  left,
  right,
}: PickerFieldBase & {
  open: () => void;
  active: boolean;
  text: string;
  empty: boolean;
  a11yValue: string;
  hint: string;
  left?: ReactNode;
  right?: ReactNode;
}) {
  const { colors } = useTheme();
  const isError = !!error || state === 'error';
  const isDisabled = disabled || state === 'disabled';
  const box = useInputBox(state === 'focus' || active, isError, !!isDisabled);
  return (
    <FieldShell label={label} optional={optional} help={help} error={error} style={style}>
      <Pressable
        onPress={open}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}${optional ? `, ${t('ui:field.optional')}` : ''}, ${a11yValue}`}
        accessibilityHint={error ?? help ?? hint}
        accessibilityState={{ disabled: !!isDisabled }}
        style={box}
      >
        {left}
        <Txt style={[font(400, 17, 24), { flex: 1, color: !empty && !isDisabled ? colors.ink : colors.inkMuted }]}>{text}</Txt>
        {right}
      </Pressable>
    </FieldShell>
  );
}

/** iOS picker in a bottom panel with Cancel / Done (Android uses the system dialog). */
function IosPickerPanel({ visible, onCancel, onDone, children }: { visible: boolean; onCancel: () => void; onDone: () => void; children: ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onCancel} accessible={false} />
      <View style={[styles.iosSheet, { backgroundColor: colors.surfaceRaised, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl }]}>
        <View style={styles.iosBar}>
          <TextButton label={t('common:actions.cancel')} tone="muted" onPress={onCancel} />
          <TextButton label={t('common:actions.done')} onPress={onDone} />
        </View>
        {children}
      </View>
    </Modal>
  );
}

const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** "Tue, Nov 17, 2026". */
export const formatDateField = (iso: string) => `${formatDayDate(iso)}, ${iso.slice(0, 4)}`;

/** Date field: "Tue, Nov 17, 2026"; system date picker (Android dialog, iOS inline calendar in a panel). */
export function DateField({
  value,
  onChange,
  minimumDate,
  maximumDate,
  ...base
}: PickerFieldBase & {
  /** 'YYYY-MM-DD' or null. */
  value: string | null;
  onChange: (iso: string) => void;
  minimumDate?: string;
  maximumDate?: string;
}) {
  const { colors, dark } = useTheme();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());
  const initial = value ? toDate(value) : new Date();
  const min = minimumDate ? toDate(minimumDate) : undefined;
  const max = maximumDate ? toDate(maximumDate) : undefined;
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initial,
        mode: 'date',
        minimumDate: min,
        maximumDate: max,
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(toIso(date));
        },
      });
    } else {
      setDraft(initial);
      setIosOpen(true);
    }
  };
  return (
    <>
      <PickerBox
        {...base}
        open={open}
        active={iosOpen}
        empty={!value}
        text={value ? formatDateField(value) : (base.placeholder ?? t('ui:date.placeholder'))}
        a11yValue={value ? formatDateField(value) : t('ui:date.notSet')}
        hint={t('ui:date.hint')}
        right={<Icon name="calendar" size={20} color={colors.inkMuted} />}
      />
      {Platform.OS === 'ios' ? (
        <IosPickerPanel
          visible={iosOpen}
          onCancel={() => setIosOpen(false)}
          onDone={() => {
            setIosOpen(false);
            onChange(toIso(draft));
          }}
        >
          <DateTimePicker
            value={draft}
            mode="date"
            display="inline"
            themeVariant={dark ? 'dark' : 'light'}
            accentColor={colors.brand}
            minimumDate={min}
            maximumDate={max}
            onChange={(_, d) => d && setDraft(d)}
          />
        </IosPickerPanel>
      ) : null}
    </>
  );
}

/**
 * Time field: "10:10 AM"; system time picker with a 5-minute step (product.md §5.0). iOS spinner uses
 * `minuteInterval`; the Android clock dialog has no step, so the chosen time is snapped to the nearest 5 minutes.
 */
export function TimeField({
  value,
  onChange,
  ...base
}: PickerFieldBase & {
  /** Minutes after midnight (0…1439) or null. */
  value: number | null;
  onChange: (minuteOfDay: number) => void;
}) {
  const { colors, dark } = useTheme();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());
  const initial = () => {
    const d = new Date();
    const m = value ?? snapToStep(d.getHours() * 60 + d.getMinutes());
    d.setHours(Math.floor(m / 60), m % 60, 0, 0);
    return d;
  };
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initial(),
        mode: 'time',
        is24Hour: false,
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(snapToStep(date.getHours() * 60 + date.getMinutes()));
        },
      });
    } else {
      setDraft(initial());
      setIosOpen(true);
    }
  };
  return (
    <>
      <PickerBox
        {...base}
        open={open}
        active={iosOpen}
        empty={value == null}
        text={value != null ? formatClock(value) : (base.placeholder ?? t('ui:time.placeholder'))}
        a11yValue={value != null ? formatClock(value) : t('ui:date.notSet')}
        hint={t('ui:time.hint')}
        right={<Icon name="clock" size={20} color={colors.inkMuted} />}
      />
      {Platform.OS === 'ios' ? (
        <IosPickerPanel
          visible={iosOpen}
          onCancel={() => setIosOpen(false)}
          onDone={() => {
            setIosOpen(false);
            onChange(draft.getHours() * 60 + draft.getMinutes());
          }}
        >
          <DateTimePicker
            value={draft}
            mode="time"
            display="spinner"
            minuteInterval={5}
            themeVariant={dark ? 'dark' : 'light'}
            onChange={(_, d) => d && setDraft(d)}
          />
        </IosPickerPanel>
      ) : null}
    </>
  );
}

/**
 * Select field ("Agency or employer"): looks like an input with ▾; `onPress` opens the screen's chooser sheet. `left`
 * for an AgencyDot before the value.
 */
export function SelectField({
  value,
  onPress,
  left,
  ...base
}: PickerFieldBase & { value: string | null; onPress: () => void; left?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <PickerBox
      {...base}
      open={onPress}
      active={false}
      empty={!value}
      text={value ?? base.placeholder ?? ''}
      a11yValue={value ?? t('ui:date.notSet')}
      hint={t('ui:select.hint')}
      left={value ? left : undefined}
      right={<Icon name="chev-d" size={20} color={colors.inkMuted} />}
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  lbl: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  underRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  msg: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  input: { flex: 1, minHeight: 48, paddingVertical: 12, paddingHorizontal: 0 },
  multi: { minHeight: 84, paddingTop: 13, textAlignVertical: 'top' },
  iosSheet: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: 32 },
  iosBar: { flexDirection: 'row', justifyContent: 'space-between' },
});
