import { useFocusEffect, usePreventRemove } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n';
import { router } from '@/services/router';
import { font, useTheme } from '@/theme';

import { Button, IconButton } from './Button';
import { formSheetMaxHeight, sheetRoom, useKeyboardOverlap, useRevealFocused } from './keyboard';
import { amountRowStacked, formCellBasis } from './textLayout';
import { Txt } from './Txt';

// ---------------------------------------------------------------- Confirm dialog

export interface DialogCardProps {
  title: string;
  body?: string;
  /** Safe action, LEFT (product.md §5.0). Default "Cancel". */
  cancelLabel?: string;
  /** Action, RIGHT: red when `destructive`, else primary. */
  confirmLabel: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /** Confirm running (spinner, both buttons off). */
  busy?: boolean;
  /** Extra content between text and buttons. */
  children?: ReactNode;
  confirmDisabled?: boolean;
}

/** The dialog card (tb-dialog): title 20/26, body 15/22 muted, Cancel (secondary, left) + action (right). */
export function DialogCard({
  title,
  body,
  cancelLabel,
  confirmLabel,
  destructive,
  onCancel,
  onConfirm,
  busy,
  children,
  confirmDisabled,
}: DialogCardProps) {
  const { colors, radius, shadows } = useTheme();
  // iOS QA iOS-01: at Accessibility XL two side-by-side buttons got ~85 dp of text each ("Cance / l"); the width a
  // button asks for grows with the text size, so they go under each other.
  const cell = { flexGrow: 1, flexBasis: formCellBasis(useWindowDimensions().fontScale, 110) };
  return (
    <View
      accessibilityViewIsModal
      style={[styles.dialog, { backgroundColor: colors.surfaceRaised, borderRadius: radius.xl, boxShadow: shadows.sheet }]}
    >
      <Txt accessibilityRole="header" variant="title">
        {title}
      </Txt>
      {body ? <Txt style={[font(400, 15, 22), { color: colors.inkMuted }]}>{body}</Txt> : null}
      {children}
      <View style={styles.acts}>
        <Button variant="secondary" label={cancelLabel ?? t('common:actions.cancel')} onPress={onCancel} disabled={busy} style={cell} block />
        <Button
          variant={destructive ? 'danger' : 'primary'}
          label={confirmLabel}
          onPress={onConfirm}
          loading={busy}
          disabled={confirmDisabled}
          style={cell}
          block
        />
      </View>
    </View>
  );
}

/**
 * Confirm dialog: safe button left, destructive (red) right; scrim tap / back = cancel.
 * `<ConfirmDialog visible={open} title="Close LKS-100 with $120.00 unpaid?" body="It stays in reports as short-paid."
 *   confirmLabel="Close" destructive onCancel={…} onConfirm={…} />`
 */
export function ConfirmDialog({ visible, ...card }: DialogCardProps & { visible: boolean }) {
  const { colors } = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={card.busy ? undefined : card.onCancel}
    >
      <DialogLayer scrim={colors.scrim} onCancel={card.busy ? undefined : card.onCancel}>
        <DialogCard {...card} />
      </DialogLayer>
    </Modal>
  );
}

function DialogLayer({ scrim, onCancel, children }: { scrim: string; onCancel?: () => void; children: ReactNode }) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.center}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: scrim }]} onPress={onCancel} accessible={false} importantForAccessibility="no" />
      {children}
    </KeyboardAvoidingView>
  );
}

/** "Discard changes?" — Keep editing (left) / Discard (red, right). */
export function DiscardDialog({ visible, onKeep, onDiscard }: { visible: boolean; onKeep: () => void; onDiscard: () => void }) {
  return (
    <ConfirmDialog
      visible={visible}
      title={t('ui:sheet.discardTitle')}
      cancelLabel={t('ui:sheet.keepEditing')}
      confirmLabel={t('ui:sheet.discard')}
      destructive
      onCancel={onKeep}
      onConfirm={onDiscard}
    />
  );
}

/**
 * For a screen presented as a native sheet (S-04, S-04a, S-05, S-14 formSheet) or any form screen: while `dirty`,
 * leaving (swipe down, back, router.back) asks "Discard changes?". Render the returned element.
 *
 * A008 B-47: "Discard" must turn the prevention OFF before the blocked action runs again — `repeat()` disables it and
 * re-dispatches in the same batch; `leaving` keeps the prop false so the hook does not switch it back on.
 */
export function useDiscardGuard(dirty: boolean): ReactNode {
  const [pending, setPending] = useState<null | (() => void)>(null);
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(dirty && !leaving, ({ repeat }) => setPending(() => repeat));
  return (
    <DiscardDialog
      visible={!!pending}
      onKeep={() => setPending(null)}
      onDiscard={() => {
        const repeat = pending;
        setPending(null);
        setLeaving(true);
        repeat?.();
      }}
    />
  );
}

// ---------------------------------------------------------------- Sheet parts

/**
 * iOS QA iOS-05: the sheet header grows with the text size only up to 130 %. At Accessibility XL with the keyboard up
 * it took 240 dp of the sheet, leaving a 124 dp scroll area: the second password field sat under the footer button.
 */
export const SHEET_HEADER_MAX_SCALE = 1.3;

/** Sheet header (tb-sheet-h): title 20/26 + subtitle 14 muted, close ✕ on the right. */
export function SheetHeader({ title, subtitle, onClose }: { title?: string; subtitle?: string; onClose?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sh}>
      <View style={{ flex: 1, minWidth: 0, paddingTop: 8 }}>
        {title ? (
          <Txt accessibilityRole="header" variant="title" maxFontSizeMultiplier={SHEET_HEADER_MAX_SCALE}>
            {title}
          </Txt>
        ) : null}
        {subtitle ? (
          <Txt maxFontSizeMultiplier={SHEET_HEADER_MAX_SCALE} style={[font(400, 14, 20), { color: colors.inkMuted, marginTop: 2 }]}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {onClose ? <IconButton icon="x" accessibilityLabel={t('ui:sheet.close')} onPress={onClose} /> : null}
    </View>
  );
}

/** True while a sheet's footer should shrink to its essentials (keyboard up at large text, B-07). */
export const CompactSheetFooter = createContext(false);

/** Sheet footer (tb-sheet-f): top hairline, padding 12/20, gap 8 — a `LiveTotal` then the primary button. */
export function SheetFooter({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, size } = useTheme();
  // B-11: the hairline spans the sheet, the content (live total + button) stays in the 600 dp column on a tablet.
  return (
    <View style={[styles.sf, { borderTopColor: colors.line }, style]}>
      <View style={{ width: '100%', maxWidth: size.contentMax - 40, alignSelf: 'center', gap: 8 }}>{children}</View>
    </View>
  );
}

/**
 * Live result right above the main button (tb-live): brand-soft box, explanation left ("1 h 10 min worked →
 * **2.0 h billed**"), amount right (22 bold). `muted` for a not-billable result.
 */
export function LiveTotal({ children, value, muted }: { children: ReactNode; value: string; muted?: boolean }) {
  const { colors, radius } = useTheme();
  const fg = muted ? colors.statusDraftFg : colors.onBrandSoft;
  // B9: from 150 % text the amount goes under the explanation; the amount itself never breaks ("$110.0 / 0").
  const stacked = amountRowStacked(useWindowDimensions().fontScale);
  // B-07: with the keyboard up at large text the sheet keeps only the amount, so the focused field has room above it.
  const compact = useContext(CompactSheetFooter);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.live,
        stacked && !compact && styles.liveStacked,
        compact && styles.liveCompact,
        { backgroundColor: muted ? colors.statusDraftBg : colors.brandSoft, borderRadius: radius.md },
      ]}
    >
      {compact ? null : <Txt style={[font(400, 14, 20), { color: fg }, stacked ? { alignSelf: 'stretch' } : { flex: 1 }]}>{children}</Txt>}
      <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[font(700, 22, 28), { color: fg, flexShrink: 0 }]}>
        {value}
      </Txt>
    </View>
  );
}

/** Bold part inside LiveTotal / any Txt. */
export function B({ children }: { children: ReactNode }) {
  return <Txt style={{ fontFamily: 'IBMPlexSans_600SemiBold' }}>{children}</Txt>;
}

/** Sheet surface (grab handle, header, body, footer) — also drawn statically in the gallery. */
export function SheetSurface({
  title,
  subtitle,
  onClose,
  children,
  footer,
  grab,
  style,
}: {
  title?: string;
  subtitle?: string;
  onClose?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  grab?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radius, shadows } = useTheme();
  return (
    <View
      style={[
        styles.sheet,
        { backgroundColor: colors.surfaceRaised, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, boxShadow: shadows.sheet },
        style,
      ]}
    >
      {grab ?? <View style={[styles.grab, { backgroundColor: colors.lineStrong }]} />}
      {title || onClose ? <SheetHeader title={title} subtitle={subtitle} onClose={onClose} /> : null}
      {children}
      {footer}
    </View>
  );
}

// ---------------------------------------------------------------- Bottom sheet (Modal)

/**
 * Bottom sheet over the current screen (choose an agency, Export CSV, line note — anything that is not its own route):
 * drag the handle down, tap the scrim, ✕ / back closes it. With `dirty` any of those first asks "Discard changes?".
 * The body scrolls; the keyboard pushes it up (Android too, measured — A008 B-72d); when little room is left the footer
 * scrolls with the fields. Max width 600 on tablets. Its window follows the app theme (modules/system-bars).
 */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  dirty,
  revealToEnd = false,
}: {
  visible: boolean;
  /** Close for real (after the discard check). */
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Sticky part under the scrolling body (LiveTotal + Button) — wrapped in SheetFooter. */
  footer?: ReactNode;
  dirty?: boolean;
  /** iOS: with the keyboard up, also bring up what is under the field in the body (S-12a "Open job", iOS QA B11). */
  revealToEnd?: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [drag] = useState(() => new Animated.Value(height));
  const [asking, setAsking] = useState(false);
  const root = useRef<ComponentRef<typeof View>>(null);
  const keyboard = useKeyboardOverlap(root);
  const room = sheetRoom(height, keyboard.overlap, insets);
  const body = useRef<ComponentRef<typeof ScrollView>>(null);
  // B4: compact, the footer scrolls with the fields — show it (S-22 "Set password and back up" on iPhone SE).
  useRevealFocused(body, room.compact || revealToEnd);

  useEffect(() => {
    if (visible) {
      drag.setValue(height);
      Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 18 }).start();
    }
  }, [visible, drag, height]);

  const requestClose = () => {
    if (dirty) {
      Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      setAsking(true);
    } else {
      Animated.timing(drag, { toValue: height, duration: 180, useNativeDriver: true }).start(() => onClose());
    }
  };

  const pan = usePanGesture({
    runOnJS: true,
    onUpdate: (e) => drag.setValue(Math.max(0, e.translationY)),
    onDeactivate: (e) => {
      if (e.translationY > 120 || e.velocityY > 900) requestClose();
      else Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
    },
  });

  const foot = footer ? <SheetFooter style={{ paddingBottom: room.compact ? 8 : room.paddingBottom - 12 }}>{footer}</SheetFooter> : null;

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={requestClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View ref={root} onLayout={keyboard.onLayout} style={[styles.bottom, { paddingBottom: room.keyboardSpace }]}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: colors.scrim, opacity: drag.interpolate({ inputRange: [0, height], outputRange: [1, 0], extrapolate: 'clamp' }) },
            ]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} accessible={false} importantForAccessibility="no" />
          </Animated.View>
          <Animated.View style={[styles.sheetWrap, { maxHeight: room.maxHeight, transform: [{ translateY: drag }] }]}>
            <SheetSurface
              title={title}
              subtitle={subtitle}
              onClose={requestClose}
              style={!footer ? { paddingBottom: room.paddingBottom } : undefined}
              grab={
                <GestureDetector gesture={pan}>
                  <View
                    style={styles.grabArea}
                    accessible
                    accessibilityRole="button"
                    accessibilityLabel={t('ui:sheet.close')}
                    accessibilityHint={t('ui:sheet.dragHint')}
                    onAccessibilityTap={requestClose}
                  >
                    <View style={[styles.grab, { backgroundColor: colors.lineStrong }]} />
                  </View>
                </GestureDetector>
              }
              footer={room.compact ? undefined : foot}
            >
              <ScrollView ref={body} bounces={false} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} contentContainerStyle={styles.sheetBody} style={{ flexGrow: 0 }}>
                {children}
                {room.compact ? foot : null}
              </ScrollView>
            </SheetSurface>
          </Animated.View>
          {asking ? (
            <View style={StyleSheet.absoluteFill}>
              <DialogLayer scrim="transparent" onCancel={() => setAsking(false)}>
                <DialogCard
                  title={t('ui:sheet.discardTitle')}
                  cancelLabel={t('ui:sheet.keepEditing')}
                  confirmLabel={t('ui:sheet.discard')}
                  destructive
                  onCancel={() => setAsking(false)}
                  onConfirm={() => {
                    setAsking(false);
                    onClose();
                  }}
                />
              </DialogLayer>
            </View>
          ) : null}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

// ---------------------------------------------------------------- SheetFrame (route presented as a native sheet)

/**
 * Frame of a route presented as a sheet (S-04 Complete job, S-04a Expense, S-05 Cancelled / No-show, S-14 Record
 * payment — `presentation: 'formSheet', sheetAllowedDetents: 'fitToContents'` in RootNavigator; a bottom sheet on
 * Android, the iOS sheet on iOS). The native sheet takes the height of what this renders: the header, a body that
 * scrolls once the frame reaches the window height (A008 B-48: a taller form pushed Save off screen), the footer
 * (LiveTotal + primary button) always visible, and a spacer the height of the keyboard's overlap. ✕ = router.back();
 * with `dirty`, leaving asks "Discard changes?" (useDiscardGuard).
 */
export function SheetFrame({
  title,
  subtitle,
  footer,
  children,
  dirty = false,
  onClose,
}: {
  title: string;
  subtitle?: string;
  footer?: ReactNode;
  children: ReactNode;
  dirty?: boolean;
  /** Default router.back() (the guard asks first when dirty). */
  onClose?: () => void;
}) {
  const { colors, size } = useTheme();
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const root = useRef<ComponentRef<typeof View>>(null);
  const keyboard = useKeyboardOverlap(root);
  const body = useRef<ComponentRef<typeof ScrollView>>(null);
  useRevealFocused(body);
  const guard = useDiscardGuard(dirty);
  const spacer = Math.max(0, keyboard.overlap - insets.bottom);
  return (
    <View
      ref={root}
      onLayout={keyboard.onLayout}
      style={{ maxHeight: formSheetMaxHeight(height, insets, Platform.OS), backgroundColor: colors.surfaceRaised }}
    >
      <View style={[styles.frameHead, { width: '100%', maxWidth: size.contentMax, alignSelf: 'center' }]}>
        <SheetHeader title={title} subtitle={subtitle} onClose={onClose ?? (() => router.back())} />
      </View>
      {/* B2 (iPad): the iOS sheet resizes the scroll view it finds to the sheet's frame, origin included, which drew the
          fields over the title. Inside its own unflattened box a reset origin is still under the title, and what
          overflows is clipped. */}
      <View collapsable={false} style={styles.frameScroll}>
        <ScrollView
          ref={body}
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustKeyboardInsets={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={[styles.sheetBody, styles.frameBody, { maxWidth: size.contentMax }]}
        >
          {children}
        </ScrollView>
      </View>
      {footer ? (
        <CompactSheetFooter value={spacer > 0 && amountRowStacked(fontScale)}>
          <SheetFooter style={{ paddingBottom: 8 + (spacer > 0 ? 0 : insets.bottom) }}>{footer}</SheetFooter>
        </CompactSheetFooter>
      ) : null}
      <View style={{ height: spacer }} />
      {guard}
    </View>
  );
}

// ---------------------------------------------------------------- Snackbar

export interface SnackbarAction {
  label: string;
  onPress: () => void;
}

export interface SnackbarOptions {
  message: string;
  /** Up to two actions ("Undo", "View"). */
  actions?: SnackbarAction[];
  /** ms; default 5000 (longer when a screen reader is on). */
  duration?: number;
}

type SnackState = (SnackbarOptions & { id: number }) | null;
let snack: SnackState = null;
let snackId = 0;
let offset: number | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/**
 * Show a snackbar (replaces the one showing). product.md §5.0: Undo for 5 s after closing / deleting a job:
 * `showSnackbar({ message: 'Added to Lakeside invoice (Nov 16–29)', actions: [{ label: 'Undo', onPress: undo }, { label: 'View', onPress: open }] })`.
 */
export function showSnackbar(options: SnackbarOptions): void {
  snack = { ...options, id: ++snackId };
  emit();
}

export function hideSnackbar(): void {
  snack = null;
  emit();
}

/**
 * While this screen is focused, keep the snackbar `px` above the bottom safe area — above a tab bar + FAB so a late Undo
 * tap never lands on the FAB (fact expo-device-bugs-checklist, A006 B-27). Default 16 (screens without a tab bar).
 */
/** Tab bar height + a gap: the offset for tab screens without a FAB (Invoices, Reports, More — B-08). */
export const TAB_SNACK_OFFSET = 80;

export function useSnackbarOffset(px: number) {
  useFocusEffect(
    useCallback(() => {
      offset = px;
      emit();
      return () => {
        offset = null;
        emit();
      };
    }, [px]),
  );
}

/** The snackbar card (tb-snack): inverse-surface, message, actions in inverse-accent. Drawn statically in the gallery. */
export function SnackbarCard({ message, actions, onDismiss, style }: { message: string; actions?: SnackbarAction[]; onDismiss?: () => void; style?: StyleProp<ViewStyle> }) {
  const { colors, radius, shadows } = useTheme();
  // B10: at large text the actions took the row and the message broke mid-word ("Lakesid / e"). From 150 % the message
  // gets the whole width with the actions under it; its text grows to 150 % at most (the screen reader reads it all);
  // a tap on the message closes the card when it sits on something to tap.
  const stacked = amountRowStacked(useWindowDimensions().fontScale);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.snack, stacked && styles.snackStacked, { backgroundColor: colors.inverseSurface, borderRadius: radius.md, boxShadow: shadows.raised }, style]}
    >
      <Pressable onPress={onDismiss} disabled={!onDismiss} accessible={false} style={stacked ? { alignSelf: 'stretch' } : { flex: 1 }}>
        <Txt maxFontSizeMultiplier={SNACK_MAX_SCALE} style={[font(400, 15, 20), { color: colors.inverseInk, paddingVertical: 8 }]}>
          {message}
        </Txt>
      </Pressable>
      <View style={stacked ? styles.snackActsStacked : styles.snackActs}>
      {actions?.slice(0, 2).map((a) => (
        <Pressable
          key={a.label}
          onPress={() => {
            onDismiss?.();
            a.onPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          style={({ pressed }) => [styles.snackAct, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Txt maxFontSizeMultiplier={SNACK_MAX_SCALE} style={[font(700, 15, 20), { color: colors.inverseAccent }]}>
            {a.label}
          </Txt>
        </Pressable>
      ))}
      </View>
    </View>
  );
}

/** Largest text scale inside the snackbar (B10): it floats over the screen, so it may not grow without bound. */
export const SNACK_MAX_SCALE = 1.5;

/** Mounted once at the app root (app/_layout.tsx). */
export function SnackbarHost() {
  const s = useSyncExternalStore(subscribe, () => snack);
  const extra = useSyncExternalStore(subscribe, () => offset);
  const { size } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!s) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const words = [s.message, ...(s.actions?.map((a) => a.label) ?? [])].join('. ');
    AccessibilityInfo.announceForAccessibility(words);
    (async () => {
      const base = s.duration ?? 5000;
      let ms = base;
      try {
        if (await AccessibilityInfo.isScreenReaderEnabled()) ms = Math.max(base * 2, 10000);
        if (Platform.OS === 'android') ms = Math.max(ms, await AccessibilityInfo.getRecommendedTimeoutMillis(base));
      } catch {
        // keep base
      }
      if (!cancelled) timer = setTimeout(() => snack?.id === s.id && hideSnackbar(), ms);
    })();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [s]);

  if (!s) return null;
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.snackHost]}>
      <SnackbarCard
        message={s.message}
        actions={s.actions}
        onDismiss={hideSnackbar}
        style={{ marginBottom: insets.bottom + (extra ?? 16), maxWidth: size.contentMax - 24 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  dialog: { width: '100%', maxWidth: 420, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  bottom: { flex: 1, justifyContent: 'flex-end' },
  sheetWrap: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  sheet: { paddingTop: 0, flexShrink: 1 },
  sheetBody: { paddingTop: 12, paddingHorizontal: 20, paddingBottom: 16, gap: 16 },
  frameHead: { paddingTop: 8 },
  frameScroll: { flexGrow: 0, flexShrink: 1, overflow: 'hidden' },
  frameBody: { width: '100%', alignSelf: 'center' },
  grabArea: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 2 },
  grab: { width: 40, height: 5, borderRadius: 3, opacity: 0.7, alignSelf: 'center', marginTop: 8, marginBottom: 4 },
  sh: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 20, paddingRight: 8, paddingTop: 0, paddingBottom: 4 },
  sf: { paddingTop: 12, paddingHorizontal: 20, paddingBottom: 8, gap: 8, borderTopWidth: 1 },
  live: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  liveStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  liveCompact: { justifyContent: 'flex-end', paddingVertical: 4 },
  snackHost: { justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 12 },
  snack: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingLeft: 16, paddingRight: 6 },
  snackAct: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  snackStacked: { flexDirection: 'column', alignItems: 'stretch', paddingRight: 16, paddingBottom: 4 },
  snackActs: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  snackActsStacked: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 4 },
});
