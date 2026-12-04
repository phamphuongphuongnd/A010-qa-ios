import { Tabs } from 'expo-router';
import { useEffect } from 'react';

import { useOnboardingLanding } from '@/features/onboarding';
import { perfMark } from '@/perf/marks';
import { router } from '@/services/router';
import { afterFirstScreen } from '@/services/startupGate';
import { preloadTabs } from '@/services/tabPreload';
import { t } from '@/i18n';
import { TAB_ICONS, tabA11yLabel, TabIcon, useTabBarOptions } from '@/ui';

/**
 * product.md §4: five tabs — Today (S-02) · Jobs (S-07) · Invoices (S-11) · Reports (S-16) · More (S-19).
 * Owner: 1A / coordinator; tab bar look from 1D (mockup Components › Navigation: 64 high, active pill).
 */
export default function TabsLayout() {
  perfMark('tabs');
  useEffect(() => perfMark('tabsCommit'), []);
  // Once Today has settled, mount the other tabs off-screen one by one: the first tap on them is then instant.
  useEffect(() => {
    let cancel = () => {};
    const off = afterFirstScreen(() => {
      cancel = preloadTabs((href) => router.prefetch(href as never));
    });
    return () => {
      off();
      cancel();
    };
  }, []);
  const options = useTabBarOptions();
  // tabBarLabel is a function (capped text size, iOS QA B7), so the iOS label React Navigation built from the plain
  // string is given here.
  // S1: right after S-01, "Set up my first agency" lands on S-09 above the tabs.
  useOnboardingLanding();
  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('common:tabs.today'),
          tabBarAccessibilityLabel: tabA11yLabel(t('common:tabs.today'), 0, 5),
          tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.index} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: t('common:tabs.jobs'),
          tabBarAccessibilityLabel: tabA11yLabel(t('common:tabs.jobs'), 1, 5),
          tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.jobs} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="invoices"
        options={{
          title: t('common:tabs.invoices'),
          tabBarAccessibilityLabel: tabA11yLabel(t('common:tabs.invoices'), 2, 5),
          tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.invoices} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: t('common:tabs.reports'),
          tabBarAccessibilityLabel: tabA11yLabel(t('common:tabs.reports'), 3, 5),
          tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.reports} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('common:tabs.more'),
          tabBarAccessibilityLabel: tabA11yLabel(t('common:tabs.more'), 4, 5),
          tabBarIcon: ({ focused }) => <TabIcon name={TAB_ICONS.more} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
