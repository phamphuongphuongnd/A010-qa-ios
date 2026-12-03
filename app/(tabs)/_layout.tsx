import { Tabs } from 'expo-router';

import { useOnboardingLanding } from '@/features/onboarding';
import { perfMark } from '@/perf/marks';
import { t } from '@/i18n';
import { TAB_ICONS, TabIcon, useTabBarOptions } from '@/ui';

/**
 * product.md §4: five tabs — Today (S-02) · Jobs (S-07) · Invoices (S-11) · Reports (S-16) · More (S-19).
 * Owner: 1A / coordinator; tab bar look from 1D (mockup Components › Navigation: 64 high, active pill).
 */
export default function TabsLayout() {
  perfMark('tabs');
  const options = useTabBarOptions();
  // S1: right after S-01, "Set up my first agency" lands on S-09 above the tabs.
  useOnboardingLanding();
  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen
        name="index"
        options={{ title: t('common:tabs.today'), tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.index} focused={focused} /> }}
      />
      <Tabs.Screen
        name="jobs"
        options={{ title: t('common:tabs.jobs'), tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.jobs} focused={focused} /> }}
      />
      <Tabs.Screen
        name="invoices"
        options={{ title: t('common:tabs.invoices'), tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.invoices} focused={focused} /> }}
      />
      <Tabs.Screen
        name="reports"
        options={{ title: t('common:tabs.reports'), tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.reports} focused={focused} /> }}
      />
      <Tabs.Screen
        name="more"
        options={{ title: t('common:tabs.more'), tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.more} focused={focused} /> }}
      />
    </Tabs>
  );
}
