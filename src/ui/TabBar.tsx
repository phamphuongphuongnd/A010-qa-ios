import { Platform, useWindowDimensions, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

/** The five tabs' icons (design system › Icons: today, jobs, invoices, reports, more). */
export const TAB_ICONS = { index: 'today', jobs: 'jobs', invoices: 'invoices', reports: 'reports', more: 'more' } as const satisfies Record<
  string,
  IconName
>;

/** Tab icon in the 56×30 pill (tb-tab .pill): brand-soft pill + on-brand-soft icon when active, ink-muted otherwise. */
export function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: 56,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors.brandSoft : 'transparent',
      }}
    >
      <Icon name={name} size={24} color={focused ? colors.onBrandSoft : colors.inkMuted} />
    </View>
  );
}

/**
 * Largest text scale of the tab labels (iOS QA B7, Android LB-02): the bar is 64 high and a fifth of the width, so at
 * 200 % "Today / Invoices / Reports" were cut to "To… / Inv… / Re…". Up to 130 % (115 % on phones under 360 wide, where
 * "Invoices" needs it) the labels still grow with the system text; the screen reader reads the full name anyway.
 */
export function tabLabelMaxScale(width: number): number {
  return width < 360 ? 1.15 : 1.3;
}

/** VoiceOver label of a tab, as React Navigation builds it for a plain string label ("Jobs, tab, 2 of 5"); iOS only. */
export function tabA11yLabel(title: string, index: number, count: number): string | undefined {
  return Platform.OS === 'ios' ? `${title}, tab, ${index + 1} of ${count}` : undefined;
}

/**
 * Tabs `screenOptions` for the mockup's tab bar (tb-tabbar): surface-raised, top hairline, 64 high + bottom safe area,
 * labels 12/16 (active brand, semibold). `<Tabs screenOptions={useTabBarOptions()}>` and per tab
 * `tabBarIcon: ({ focused }) => <TabIcon name="today" focused={focused} />`.
 */
export function useTabBarOptions() {
  const { colors, size } = useTheme();
  const insets = useSafeAreaInsets();
  const maxScale = tabLabelMaxScale(useWindowDimensions().width);
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.brand,
    tabBarInactiveTintColor: colors.inkMuted,
    tabBarStyle: {
      backgroundColor: colors.surfaceRaised,
      borderTopColor: colors.line,
      borderTopWidth: 1,
      height: size.tabbar + insets.bottom,
      paddingBottom: insets.bottom,
      elevation: 0,
    },
    tabBarItemStyle: { paddingTop: 6, paddingBottom: 4, gap: 3 },
    tabBarIconStyle: { width: 56, height: 30 },
    tabBarLabelStyle: { ...font(500, 12, 16) },
    tabBarAllowFontScaling: true,
    tabBarLabel: ({ color, children }: { color: ColorValue; children: string }) => (
      <Txt numberOfLines={1} maxFontSizeMultiplier={maxScale} style={[font(500, 12, 16), { color, textAlign: 'center' }]}>
        {children}
      </Txt>
    ),
    sceneStyle: { backgroundColor: colors.surface },
  } as const;
}
