import { Tabs } from 'expo-router';
import { BarChart3, CalendarCheck, FileText, Menu, Sun } from 'lucide-react-native';

import { t } from '@/i18n';

/**
 * product.md §4: five tabs — Today (S-02) · Jobs (S-07) · Invoices (S-11) · Reports (S-16) · More (S-19).
 * Owner: 1A / coordinator. 1D replaces the default tab bar with the mockup's (TabIcon / useTabBarOptions from '@/ui').
 */
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"
        options={{ title: t('common:tabs.today'), tabBarIcon: ({ color, size }) => <Sun color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="jobs"
        options={{ title: t('common:tabs.jobs'), tabBarIcon: ({ color, size }) => <CalendarCheck color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="invoices"
        options={{ title: t('common:tabs.invoices'), tabBarIcon: ({ color, size }) => <FileText color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="reports"
        options={{ title: t('common:tabs.reports'), tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="more"
        options={{ title: t('common:tabs.more'), tabBarIcon: ({ color, size }) => <Menu color={color} size={size} /> }}
      />
    </Tabs>
  );
}
