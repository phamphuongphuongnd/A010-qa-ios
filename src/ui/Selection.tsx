import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { t } from '@/i18n';
import { font, useTheme } from '@/theme';

import { haptics } from './haptics';
import { AnyIcon, Icon, type IconSource } from './Icon';
import { segmentedLayout } from './textLayout';
import { TOUCH_MIN } from './touch';
import { Txt } from './Txt';

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Spoken instead of label. */
  accessibilityLabel?: string;
}

/**
 * Segmented control (tb-seg: "Upcoming | Already done", "Open | Sent | Paid | All"): sunken track, the chosen part
 * raised. Tick haptic on change. Each option's frame is the full 48 track height (A008 B-75). `stacked` = one option per
 * row (long labels at 200 % on 320 dp — fact expo-device-bugs-checklist). By default the layout follows the window width
 * and text size (segmentedLayout): one row, a row that slides sideways when it is too narrow (B-09), or stacked from
 * 200 % text.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  stacked,
  style,
}: {
  options: readonly Choice<T>[];
  value: T;
  onChange: (v: T) => void;
  accessibilityLabel?: string;
  /** Default: from the window width and text size (segmentedLayout, iOS QA B9 / LB-02 / B-09). */
  stacked?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radius, shadows } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const layout = stacked === undefined ? segmentedLayout(width, fontScale, options.length) : stacked ? 'stack' : 'row';
  const stack = layout === 'stack';
  const scroll = layout === 'scroll';
  // Scroll layout: keep the chosen option in view (it may start off-screen, e.g. "This year" of 4).
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const xs = useRef(new Map<string, number>());
  useEffect(() => {
    if (!scroll) return;
    const x = xs.current.get(value);
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - 12), animated: true });
  }, [scroll, value]);
  const items = options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onLayout={scroll ? (e) => void xs.current.set(o.value, e.nativeEvent.layout.x) : undefined}
            onPress={() => {
              if (!on) {
                haptics.tick();
                onChange(o.value);
              }
            }}
            accessibilityRole="radio"
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            accessibilityState={{ checked: on, selected: on }}
            style={[
              styles.segItem,
              scroll ? { paddingHorizontal: 16, flexGrow: 1 } : !stack && { flex: 1 },
              { borderRadius: radius.sm },
              on && { backgroundColor: colors.surfaceRaised, boxShadow: shadows.raised },
            ]}
          >
            <Txt align="center" numberOfLines={scroll ? 1 : undefined} style={[font(on ? 600 : 500, 15, 20), { color: on ? colors.ink : colors.inkMuted }]}>
              {o.label}
            </Txt>
          </Pressable>
        );
  });
  const track = { backgroundColor: colors.surfaceSunken, borderRadius: radius.md };
  if (scroll) {
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[track, style]}>
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.seg, { flexGrow: 1 }]}>
          {items}
        </ScrollView>
      </View>
    );
  }
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[styles.seg, track, stack && styles.segStacked, style]}>
      {items}
    </View>
  );
}

/**
 * Choice chips (tb-choice: assignment type, filters): 40 high pills in a 48 touch frame. Single choice (`value`) or
 * several (`values`). Selected = brand-soft + brand border + check.
 */
export function ChoiceChips<T extends string>({
  options,
  value,
  values,
  onChange,
  onToggle,
  accessibilityLabel,
}: {
  options: readonly (Choice<T> & { icon?: IconSource })[];
  value?: T | null;
  values?: readonly T[];
  onChange?: (v: T) => void;
  onToggle?: (v: T, on: boolean) => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const multi = values !== undefined;
  return (
    <View accessibilityRole={multi ? undefined : 'radiogroup'} accessibilityLabel={accessibilityLabel} style={styles.chips}>
      {options.map((o) => {
        const on = multi ? values.includes(o.value) : o.value === value;
        const fg = on ? colors.onBrandSoft : colors.ink;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              haptics.tick();
              if (multi) onToggle?.(o.value, !on);
              else if (!on) onChange?.(o.value);
            }}
            accessibilityRole={multi ? 'checkbox' : 'radio'}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            accessibilityState={{ checked: on }}
            style={styles.chipFrame}
          >
            {({ pressed }) => (
              <View
                style={[
                  styles.choice,
                  on
                    ? { backgroundColor: colors.brandSoft, borderColor: colors.brand }
                    : { backgroundColor: pressed ? colors.surfaceSunken : colors.surfaceRaised, borderColor: colors.lineStrong },
                ]}
              >
                {on ? <Icon name="check" size={18} strokeWidth={2} color={fg} /> : o.icon ? <AnyIcon icon={o.icon} size={18} color={fg} /> : null}
                <Txt style={[font(on ? 600 : 500, 15, 20), { color: fg }]}>{o.label}</Txt>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Surcharge override chip (tb-surch, S-03 / S-04): "After-hours · Auto · Off". Tapping toggles it; `mode` is the small
 * second word set by the screen ("Auto · On", "Set by you · On").
 */
export function SurchargeChip({
  label,
  mode,
  on,
  onPress,
}: {
  label: string;
  mode: string;
  on: boolean;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const fg = on ? colors.onBrandSoft : colors.ink;
  return (
    <Pressable
      onPress={() => {
        haptics.tick();
        onPress?.();
      }}
      accessibilityRole="switch"
      accessibilityLabel={`${label}, ${mode}`}
      accessibilityState={{ checked: on }}
      style={styles.chipFrame}
    >
      <View style={[styles.surch, on ? { backgroundColor: colors.brandSoft, borderColor: colors.brand } : { backgroundColor: colors.surfaceRaised, borderColor: colors.lineStrong }]}>
        {on ? <Icon name="check" size={16} strokeWidth={2} color={fg} /> : null}
        <Txt style={[font(600, 14, 20), { color: fg }]}>{label}</Txt>
        <Txt style={[font(500, 12, 16), { color: on ? colors.onBrandSoft : colors.inkMuted }]}>{mode}</Txt>
      </View>
    </Pressable>
  );
}

/** Switch 52×32 (tb-switch): off = outline + small grey knob, on = brand + larger knob. Control only — label it. */
export function Switch({
  value,
  onChange,
  accessibilityLabel,
  disabled,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptics.tick();
        onChange(!value);
      }}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={[styles.switchFrame, { opacity: disabled ? 0.5 : 1 }]}
    >
      <View
        style={[
          styles.track,
          value ? { backgroundColor: colors.brand, borderColor: colors.brand } : { backgroundColor: colors.surfaceRaised, borderColor: colors.lineStrong },
        ]}
      >
        <View
          style={
            value
              ? { position: 'absolute', top: 2, left: 22, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.onBrand }
              : { position: 'absolute', top: 4, left: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.lineStrong }
          }
        />
      </View>
    </Pressable>
  );
}

/** Settings row with a switch (the whole row toggles). */
export function SwitchRow({
  title,
  subtitle,
  value,
  onChange,
  disabled,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptics.tick();
        onChange(!value);
      }}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={({ pressed }) => [styles.setrow, pressed && { backgroundColor: colors.surfaceSunken }]}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt style={font(400, 16, 22)}>{title}</Txt>
        {subtitle ? <Txt style={[font(400, 13, 18), { color: colors.inkMuted }]}>{subtitle}</Txt> : null}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={value} onChange={() => {}} accessibilityLabel={title} disabled={disabled} />
      </View>
    </Pressable>
  );
}

/**
 * Stepper ([−] 2 [+]): 48 square buttons with a control border, value in the middle (tabular). `format` renders the
 * value ("2.0 h", "4 interpreters"). Announced as an adjustable control.
 */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  format = String,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
}) {
  const { colors, radius } = useTheme();
  const set = (v: number) => {
    const next = Math.min(max, Math.max(min, v));
    if (next !== value) {
      haptics.tick();
      onChange(next);
    }
  };
  const btn = (dir: -1 | 1) => {
    const off = dir < 0 ? value <= min : value >= max;
    return (
      <Pressable
        onPress={() => set(value + dir * step)}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={t(dir < 0 ? 'ui:stepper.decrease' : 'ui:stepper.increase', { label })}
        accessibilityState={{ disabled: off }}
        style={({ pressed }) => [
          styles.stepBtn,
          { borderRadius: radius.md, borderColor: off ? colors.line : colors.lineStrong, backgroundColor: pressed ? colors.surfaceSunken : colors.surfaceRaised },
        ]}
      >
        <Icon name={dir < 0 ? 'minus' : 'plus'} size={22} strokeWidth={2} color={off ? colors.inkFaint : colors.ink} />
      </Pressable>
    );
  };
  return (
    <View
      style={styles.stepper}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: format(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))}
    >
      {btn(-1)}
      <Txt style={[font(600, 17, 24), styles.stepValue]}>{format(value)}</Txt>
      {btn(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', padding: 4, gap: 4 },
  segStacked: { flexDirection: 'column' },
  segItem: { minHeight: 40, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  chipFrame: { minHeight: TOUCH_MIN, justifyContent: 'center' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
  surch: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  switchFrame: { minWidth: TOUCH_MIN, minHeight: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  track: { width: 52, height: 32, borderRadius: 16, borderWidth: 2 },
  setrow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10, paddingHorizontal: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: { width: TOUCH_MIN, height: TOUCH_MIN, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 56, textAlign: 'center' },
});

