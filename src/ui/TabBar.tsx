import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';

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
 * Tabs `screenOptions` for the mockup's tab bar (tb-tabbar): surface-raised, top hairline, 64 high + bottom safe area,
 * labels 12/16 (active brand, semibold). `<Tabs screenOptions={useTabBarOptions()}>` and per tab
 * `tabBarIcon: ({ focused }) => <TabIcon name="today" focused={focused} />`.
 */
export function useTabBarOptions() {
  const { colors, size } = useTheme();
  const insets = useSafeAreaInsets();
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
    sceneStyle: { backgroundColor: colors.surface },
  } as const;
}
