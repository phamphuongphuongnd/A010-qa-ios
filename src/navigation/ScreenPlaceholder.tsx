import { Stack } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t } from '@/i18n';

import { SCREENS, type ScreenId } from './screens';

/**
 * Stand-in for a screen that its Phase 2 session has not built yet (1A). Shows the product.md id, the title and the
 * owner so a route can be opened and checked before the real screen exists. Plain React Native on purpose: the theme
 * and UI kit arrive with 1D. Delete the import from a route file once its screen is in.
 */
export function ScreenPlaceholder({ id }: { id: ScreenId }) {
  const info = SCREENS[id];
  const title = info.title();
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={{ padding: 24, gap: 8 }}>
        <View accessible accessibilityRole="header">
          <Text style={{ fontSize: 13, opacity: 0.6 }}>{id}</Text>
          <Text style={{ fontSize: 24, fontWeight: '600' }}>{title}</Text>
        </View>
        <Text style={{ fontSize: 15 }}>{t('common:placeholder.body', { id })}</Text>
        <Text style={{ fontSize: 13, opacity: 0.6 }}>{t('common:placeholder.owner', { owner: info.owner })}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
