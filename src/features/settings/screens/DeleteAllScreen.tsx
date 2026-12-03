/**
 * S-24 Delete all data (mockup 15): "This can't be undone." Type DELETE → every agency, job, invoice, payment, CEU and
 * saved PDF goes; settings too, so the onboarding gate shows S-01 again. Backups are not touched. "Back up first".
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { routes } from '@/routes';
import { router } from '@/services/router';
import { Button, Callout, NavBar, Screen, TextField, Txt } from '@/ui';

import { deleteAllNow } from '../actions';
import { DELETE_WORD, canDeleteAll } from '../data';

export function DeleteAllScreen() {
  const { t } = useTranslation('system');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Screen header={<NavBar title={t('s24.title')} />} revealToEnd>
      <Callout tone="alert">{t('s24.warning')}</Callout>
      <Txt>{t('s24.body')}</Txt>
      <TextField
        label={t('s24.typeLabel', { word: DELETE_WORD })}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        placeholder={DELETE_WORD}
        testID="delete-confirm"
      />
      <View style={{ gap: 8 }}>
        <Button
          variant="danger"
          icon="trash"
          block
          label={t('s24.delete')}
          disabled={!canDeleteAll(typed)}
          loading={busy}
          onPress={() => {
            setBusy(true);
            // Settings are emptied → `onboarded` is false → the root gate takes the app back to S-01.
            deleteAllNow();
          }}
          testID="delete-all"
        />
        <Button variant="secondary" block label={t('s24.backupFirst')} onPress={() => router.push(routes.backup())} />
      </View>
    </Screen>
  );
}
