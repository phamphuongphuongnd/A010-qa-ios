import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';

import { t } from '@/i18n';
import { routes } from '@/routes';

/** Unknown deep link (`terpbook://nowhere`). */
export default function NotFound() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
      <Stack.Screen options={{ title: t('common:notFound.title') }} />
      <Text style={{ fontSize: 20, fontWeight: '600' }}>{t('common:notFound.title')}</Text>
      <Link href={routes.today()} style={{ fontSize: 16 }}>
        {t('common:notFound.home')}
      </Link>
    </View>
  );
}
