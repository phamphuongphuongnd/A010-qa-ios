import { Children, useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n';
import { router } from '@/services/router';
import { useTheme } from '@/theme';

import { ButtonFillContext, IconButton } from './Button';
import { useRevealFocused } from './keyboard';
import { formCellBasis } from './textLayout';
import { navBarSideWidth, TOUCH_MIN } from './touch';
import { Txt } from './Txt';

/** Content column: full width on phones, max 600 centred on tablets. */
export function Content({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { size } = useTheme();
  return <View style={[{ width: '100%', maxWidth: size.contentMax, alignSelf: 'center' }, style]}>{children}</View>;
}

/**
 * Screen frame: `surface` background, top safe area, optional bar (`header` = TitleBar / NavBar), scrolling body
 * (tb-body: side 16, bottom 24, gap 24 between sections, max width 600) and a sticky `footer` (ButtonBar). The keyboard
 * pushes the footer up (Android too); on iOS the focused field is scrolled above the keyboard (iOS QA B4).
 * `bottomInset={false}` on tab screens (the tab bar clears the system bar); `bottomSpace` adds room under the content for a FAB.
 */
export function Screen({
  children,
  header,
  footer,
  scroll = true,
  bottomInset = true,
  topInset = true,
  bottomSpace = 0,
  contentStyle,
  scrollProps,
  scrollRef,
  overlay,
  revealToEnd = false,
}: {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  bottomInset?: boolean;
  topInset?: boolean;
  bottomSpace?: number;
  contentStyle?: StyleProp<ViewStyle>;
  scrollProps?: Omit<ScrollViewProps, 'contentContainerStyle' | 'children'>;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  /** Drawn over the body (a Fab). */
  overlay?: ReactNode;
  /**
   * iOS: with the keyboard up, scroll on past the focused field toward the end while the field stays in view — for a
   * screen whose action button sits under its field in the body (S-24 "Delete all data", iOS QA B8).
   */
  revealToEnd?: boolean;
}) {
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();
  const padBottom = !footer && bottomInset ? insets.bottom : 0;
  const body = [styles.body, { maxWidth: size.contentMax, gap: space[6], paddingBottom: space[6] + padBottom + bottomSpace }, contentStyle];
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  useImperativeHandle(scrollRef, () => scrollView.current as ComponentRef<typeof ScrollView>, []);
  useRevealFocused(scrollView, revealToEnd);
  return (
    <View style={[styles.root, { backgroundColor: colors.surface, paddingTop: topInset ? insets.top : 0 }]}>
      {header}
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {scroll ? (
          <ScrollView ref={scrollView} keyboardShouldPersistTaps="handled" {...scrollProps} contentContainerStyle={body}>
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.root, body]}>{children}</View>
        )}
        {footer}
      </KeyboardAvoidingView>
      {overlay}
    </View>
  );
}

/** Large title of the five tabs (tb-titlebar): title-lg 28/34 bold, optional subtitle ("Wednesday, Dec 2"), right actions. */
export function TitleBar({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const { size } = useTheme();
  // B-12: on a tablet the title sits in the same centred column as the content, not at the screen's left edge.
  return (
    <View style={[styles.titlebar, { width: '100%', maxWidth: size.contentMax, alignSelf: 'center' }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt accessibilityRole="header" variant="titleLg">
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="callout" color="inkMuted" style={{ marginTop: 2 }}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right ? <View style={styles.titleRight}>{right}</View> : null}
    </View>
  );
}

/** iOS QA iOS-02: a pushed screen's title grows with the text size only up to 140 % (beside "Save" it was cut to "busine…"). */
export const NAV_TITLE_MAX_SCALE = 1.4;

/**
 * Bar of a pushed screen (tb-navbar): back ‹ (default router.back), centred title 17 semibold, right action (TextButton
 * "Save"). Both sides as wide as the wider one really is (A008 B-74), so the title stays centred without starving it.
 * The sides only get a minimum width: a fixed one made the right actions measure inside it, so "Save" (60 wide) wrapped
 * into the 48 of the back button and stayed "Sa / ve" (iOS QA B1). The title gives way (2 lines, then …).
 */
export function NavBar({
  title,
  onBack,
  back = true,
  right,
}: {
  title?: string;
  onBack?: () => void;
  back?: boolean;
  right?: ReactNode;
}) {
  const [rightW, setRightW] = useState(0);
  // styles.side.minWidth (TOUCH_MIN) is overridden below, so keep it in.
  const sideW = Math.max(TOUCH_MIN, navBarSideWidth(back, right ? rightW : 0));
  return (
    <View style={styles.navbar}>
      <View style={[styles.side, { minWidth: sideW }]} testID="navbar-left">
        {back ? <IconButton icon="chev-l" accessibilityLabel={t('ui:nav.back')} onPress={onBack ?? (() => router.back())} /> : null}
      </View>
      <View style={styles.navTitle}>
        {title ? (
          <Txt accessibilityRole="header" numberOfLines={2} variant="headline" align="center" maxFontSizeMultiplier={NAV_TITLE_MAX_SCALE}>
            {title}
          </Txt>
        ) : null}
      </View>
      <View style={[styles.side, styles.sideRight, { minWidth: sideW }]} testID="navbar-right">
        {right ? (
          <View style={styles.rightContent} onLayout={(e) => setRightW(Math.ceil(e.nativeEvent.layout.width))}>
            {right}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Sticky bottom bar for the main action(s): surface, top hairline, padding 12/16 + bottom safe area. `row` puts buttons
 * side by side (they wrap under each other at large text). `hint` under the buttons.
 */
export function ButtonBar({ children, hint, row }: { children: ReactNode; hint?: string; row?: boolean }) {
  const { colors, size } = useTheme();
  const insets = useSafeAreaInsets();
  // iOS QA iOS-04: the width a cell asks for grows with the text size, so "Email to agency" never breaks mid-word.
  const cell = { flexGrow: 1, flexBasis: formCellBasis(useWindowDimensions().fontScale, 120) };
  return (
    <View style={[styles.btnbar, { backgroundColor: colors.surface, borderTopColor: colors.line, paddingBottom: 8 + insets.bottom }]}>
      <View style={{ width: '100%', maxWidth: size.contentMax, alignSelf: 'center', gap: 8 }}>
        {row ? (
          <View style={styles.btnrow}>
            <ButtonFillContext value={true}>
              {Children.map(children, (c) => (c ? <View style={cell}>{c}</View> : null))}
            </ButtonFillContext>
          </View>
        ) : (
          children
        )}
        {hint ? (
          <Txt variant="caption" color="inkMuted" align="center">
            {hint}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { width: '100%', alignSelf: 'center', paddingTop: 4, paddingHorizontal: 16 },
  titlebar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, paddingTop: 8, paddingBottom: 12, paddingHorizontal: 16 },
  titleRight: { flexDirection: 'row', alignItems: 'center', marginRight: -8 },
  navbar: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 4 },
  side: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, minWidth: TOUCH_MIN },
  sideRight: { justifyContent: 'flex-end' },
  rightContent: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  navTitle: { flex: 1, minWidth: 0, paddingHorizontal: 4 },
  btnbar: { paddingTop: 12, paddingHorizontal: 16, borderTopWidth: 1 },
  btnrow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
