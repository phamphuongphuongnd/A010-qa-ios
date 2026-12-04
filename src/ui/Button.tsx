import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type AccessibilityProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { font, useTheme, withAlpha, type Theme } from '@/theme';

import { AnyIcon, type IconSource } from './Icon';
import { TOUCH_MIN } from './touch';
import { Txt } from './Txt';

/** Inside `<ButtonRow>` / `<ButtonBar row>` every Button fills its cell (A008 B-63). */
export const ButtonFillContext = createContext(false);

/** mockup Components › Button: primary · secondary · tonal · ghost · danger · dangerGhost. */
export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'ghost' | 'danger' | 'dangerGhost';
/** Forced visual state (gallery / screenshots). In the app the state comes from touch, focus, disabled, loading. */
export type ButtonState = 'default' | 'pressed' | 'focused' | 'disabled' | 'loading';

export interface ButtonProps extends Pick<AccessibilityProps, 'accessibilityLabel' | 'accessibilityHint'> {
  label: string;
  onPress?: () => void;
  /** primary 52 high · the others 48 (size-button). */
  variant?: ButtonVariant;
  /** sm = 48 high, 15 px label, radius 10 (job-card quick actions, sheet "+15 min"). */
  size?: 'md' | 'sm';
  icon?: IconSource;
  /** Full width. */
  block?: boolean;
  disabled?: boolean;
  loading?: boolean;
  state?: ButtonState;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** Reports how many lines the label took after each layout (a one-word label on 2 lines = broken mid-word, B-04). */
  onLabelLines?: (lines: number) => void;
}

function colorsFor(t: Theme, variant: ButtonVariant, pressed: boolean) {
  const c = t.colors;
  switch (variant) {
    case 'primary':
      return { bg: pressed ? c.brandPressed : c.brand, fg: c.onBrand, border: undefined, layer: false };
    case 'secondary':
      return { bg: pressed ? c.surfaceSunken : c.surfaceRaised, fg: c.ink, border: c.lineStrong, layer: false };
    case 'tonal':
      return { bg: c.brandSoft, fg: c.onBrandSoft, border: undefined, layer: true };
    case 'ghost':
      return { bg: 'transparent', fg: c.brand, border: undefined, layer: true };
    case 'danger':
      return { bg: c.danger, fg: c.onDanger, border: undefined, layer: true };
    case 'dangerGhost':
      return { bg: 'transparent', fg: c.danger, border: undefined, layer: true };
  }
}

/** Focus ring: 3 px `focus`, 2 px outside the control (design: outline 3px, offset 2px). Never shifts layout. */
export function FocusRing({ visible, radius, children }: { visible: boolean; radius: number; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ margin: -5, padding: 2, borderWidth: 3, borderRadius: radius + 5, borderColor: visible ? colors.focus : 'transparent' }}>
      {children}
    </View>
  );
}

/**
 * perf3: the same ring drawn INSIDE the focused control (absolute, 5 px outside its border box) instead of a wrapper
 * view around every control — one native view less per button, and only while focused. `border` = the control's own
 * border width (absolute children sit inside the border).
 */
function FocusOutline({ radius, border = 0, color }: { radius: number; border?: number; color: string }) {
  const o = -5 - border;
  return <View pointerEvents="none" style={[styles.ring, { top: o, left: o, right: o, bottom: o, borderRadius: radius + 5, borderColor: color }]} />;
}

/**
 * Button (mockup Components › Button). Five states: default, pressed (brand-pressed / sunken / state layer), focused
 * (keyboard / switch access), disabled (surface-sunken + ink-faint), loading (spinner, keeps its size, announced busy).
 * Labels wrap instead of clipping at 200 % text. One Primary per screen (design system README).
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  block,
  disabled,
  loading,
  state,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
  onLabelLines,
}: ButtonProps) {
  const t = useTheme();
  const fill = useContext(ButtonFillContext);
  const [focused, setFocused] = useState(false);
  const isLoading = loading || state === 'loading';
  const isDisabled = disabled || state === 'disabled';
  const sm = size === 'sm';
  const minHeight = sm ? t.size.touch : variant === 'primary' ? t.size.buttonPrimary : t.size.button;
  const radius = sm ? t.radius.sm : t.radius.md;
  const ghost = variant === 'ghost' || variant === 'dangerGhost';

  const ring = focused || state === 'focused';

  // perf3: one Pressable is the visible button (was: wrapper › focus ring › Pressable › button view). The wrapper stays:
  // it carries `style` / block and may be stretched by a row while the button keeps its own height.
  return (
    <View style={[block || fill ? styles.block : styles.inline, style]}>
      <Pressable
        onPress={onPress}
        disabled={isDisabled || isLoading}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: !!(isDisabled || isLoading), busy: !!isLoading }}
        testID={testID}
        style={({ pressed }) => {
          const v = colorsFor(t, variant, pressed || state === 'pressed');
          return [
            styles.btn,
            {
              minHeight: Math.max(minHeight, TOUCH_MIN),
              borderRadius: radius,
              paddingHorizontal: sm || ghost ? 12 : 20,
              backgroundColor: isDisabled ? (ghost ? 'transparent' : t.colors.surfaceSunken) : v.bg,
              borderWidth: v.border && !isDisabled ? 1 : 0,
              borderColor: v.border,
            },
          ];
        }}
      >
        {({ pressed }) => {
          const p = pressed || state === 'pressed';
          const v = colorsFor(t, variant, p);
          const fg = isDisabled ? t.colors.inkFaint : v.fg;
          return (
            <>
              {p && v.layer && !isDisabled ? (
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: withAlpha(v.fg, 0.12) }]} />
              ) : null}
              {/* Loading keeps the label's width (transparent) under the spinner, like the mockup. */}
              {icon ? <AnyIcon icon={icon} size={20} color={isLoading ? 'transparent' : fg} strokeWidth={2} /> : null}
              <Txt
                onTextLayout={onLabelLines ? (e) => onLabelLines(e.nativeEvent.lines.length) : undefined}
                style={[sm ? font(600, 15, 20) : font(600, 16, 20), { color: isLoading ? 'transparent' : fg, textAlign: 'center', flexShrink: 1 }]}
              >
                {label}
              </Txt>
              {isLoading ? (
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
                  <ActivityIndicator size={20} color={fg} />
                </View>
              ) : null}
              {ring ? <FocusOutline radius={radius} border={v.border && !isDisabled ? 1 : 0} color={t.colors.focus} /> : null}
            </>
          );
        }}
      </Pressable>
    </View>
  );
}

/** Two or three buttons sharing one row (tb-btnrow, gap 8); they wrap under each other at large text. */
export function ButtonRow({ children, minCell = 96, style }: { children: ReactNode; minCell?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.row, style]}>
      <ButtonFillContext value={true}>
        {(Array.isArray(children) ? children : [children]).map((c, i) =>
          c ? (
            <View key={i} style={{ flexGrow: 1, flexBasis: minCell }}>
              {c}
            </View>
          ) : null,
        )}
      </ButtonFillContext>
    </View>
  );
}

/** 48 round icon button (nav bar back, sheet close, "…"). Always needs an accessibilityLabel. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  tone = 'plain',
  disabled,
  testID,
}: {
  icon: IconSource;
  onPress?: () => void;
  accessibilityLabel: string;
  /** plain = ink · brand = brand-coloured icon. */
  tone?: 'plain' | 'brand';
  disabled?: boolean;
  testID?: string;
}) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const fg = tone === 'brand' ? t.colors.brand : t.colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      style={({ pressed }) => [
        styles.icon,
        { opacity: disabled ? 0.4 : 1, backgroundColor: pressed ? withAlpha(t.colors.ink, 0.08) : 'transparent' },
      ]}
    >
      <AnyIcon icon={icon} size={24} color={fg} />
      {focused ? <FocusOutline radius={24} color={t.colors.focus} /> : null}
    </Pressable>
  );
}

/** Text button in bars ("Save", "Skip", "View rules"): 16 semibold brand, 48 high. */
export function TextButton({
  label,
  onPress,
  tone = 'brand',
  disabled,
  accessibilityLabel,
  testID,
}: {
  label: string;
  onPress?: () => void;
  tone?: 'brand' | 'danger' | 'muted';
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const t = useTheme();
  const color = disabled ? t.colors.inkFaint : tone === 'danger' ? t.colors.danger : tone === 'muted' ? t.colors.inkMuted : t.colors.brand;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      style={({ pressed }) => [styles.text, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Txt style={[font(600, 16, 20), { color }]}>{label}</Txt>
    </Pressable>
  );
}

/**
 * Floating "+ Job" (Today and Jobs only — product.md §4): 56 high, radius 18, brand, shadow-raised, 16 from the right
 * edge and `bottom` above the tab bar. Place it as the last child of the screen.
 */
export function Fab({
  label,
  onPress,
  icon = 'plus',
  accessibilityLabel,
  bottom = 16,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: IconSource;
  accessibilityLabel?: string;
  bottom?: number;
  testID?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [
        styles.fab,
        { bottom, right: t.space[4], backgroundColor: pressed ? t.colors.brandPressed : t.colors.brand, boxShadow: t.shadows.raised },
      ]}
    >
      <AnyIcon icon={icon} size={24} color={t.colors.onBrand} strokeWidth={2} />
      <Txt style={[font(600, 17, 22), { color: t.colors.onBrand }]}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: { alignSelf: 'stretch' },
  inline: { alignSelf: 'flex-start' },
  center: { alignItems: 'center', justifyContent: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10 },
  ring: { position: 'absolute', borderWidth: 3 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  icon: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: TOUCH_MIN / 2, alignItems: 'center', justifyContent: 'center' },
  text: { minHeight: TOUCH_MIN, paddingHorizontal: 12, justifyContent: 'center' },
  fab: {
    position: 'absolute',
    minHeight: 56,
    paddingLeft: 18,
    paddingRight: 22,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
