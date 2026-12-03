import { Stack } from 'expo-router';
import { View } from 'react-native';

import { t } from '@/i18n';
import { NavBar, Screen, SheetFrame, TitleBar, Txt } from '@/ui';

import { SCREENS, type ScreenId } from './screens';

/**
 * Stand-in for a screen that its Phase 2 session has not built yet (1A; themed by 1D). Shows the product.md id, the
 * title and the owner so a route can be opened and checked before the real screen exists. Tab roots get the large
 * title, pushed screens the nav bar with Back, sheets the SheetFrame. Delete the import from a route file once its screen is in.
 */
export function ScreenPlaceholder({ id }: { id: ScreenId }) {
  const info = SCREENS[id];
  const title = info.title();
  const tab = info.routes.some((r) => r.startsWith('app/(tabs)/'));
  const sheet = 'sheet' in info && info.sheet;
  const body = (
    <View style={{ gap: 8 }}>
      {!tab ? (
        <Txt variant="caption" color="inkMuted">
          {id}
        </Txt>
      ) : null}
      <Txt>{t('common:placeholder.body', { id })}</Txt>
      <Txt variant="caption" color="inkMuted">
        {t('common:placeholder.owner', { owner: info.owner })}
      </Txt>
    </View>
  );
  if (sheet) return <SheetFrame title={title}>{body}</SheetFrame>;
  return (
    <>
      <Stack.Screen options={{ title }} />
      <Screen header={tab ? <TitleBar title={title} subtitle={id} /> : <NavBar title={title} />} bottomInset={!tab}>
        {body}
      </Screen>
    </>
  );
}
