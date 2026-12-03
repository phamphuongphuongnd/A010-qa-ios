/**
 * S-19 More (tab 5, mockup 15): Work (Agencies & employers · CEU log), Money (Your business info · Set-aside), App
 * (Reminders & holidays · Backup & restore · Appearance · Load / Remove sample data · Privacy & about · Delete all data).
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useCeuLog } from '@/features/ceu/hooks';
import { progressShort } from '@/features/ceu/ceu';
import { routes } from '@/routes';
import { router } from '@/services/router';
import { useTheme } from '@/theme';
import { setThemePreference } from '@/theme/preference';
import { ConfirmDialog, GroupLabel, Icon, ListGroup, ListRow, Screen, Sheet, showSnackbar, TAB_SNACK_OFFSET, TitleBar, useSnackbarOffset, type IconName } from '@/ui';

import { loadSampleNow, removeSampleNow, useMoreValues } from '../actions';

type Theme = 'system' | 'light' | 'dark';
const THEMES: Theme[] = ['system', 'light', 'dark'];

function RowIcon({ name, danger }: { name: IconName; danger?: boolean }) {
  const { colors } = useTheme();
  return <Icon name={name} size={22} color={danger ? colors.danger : colors.inkMuted} />;
}

export function MoreScreen() {
  const { t } = useTranslation('system');
  useSnackbarOffset(TAB_SNACK_OFFSET);
  const v = useMoreValues();
  const ceu = useCeuLog();
  const [appearance, setAppearance] = useState(false);
  const [askRemove, setAskRemove] = useState(false);
  const ceuValue = ceu.cycleSet || ceu.entries.length ? progressShort(ceu.progress, ceu.cycle) : undefined;

  return (
    <>
      <Screen header={<TitleBar title={t('s19.title')} />} bottomInset={false}>
        <View style={{ gap: 8 }}>
          <GroupLabel label={t('s19.work')} />
          <ListGroup>
            <ListRow
              title={t('s19.agencies')}
              value={v.payers ? String(v.payers) : undefined}
              left={<RowIcon name="building" />}
              chevron
              onPress={() => router.push(routes.agencies())}
              testID="more-agencies"
            />
            <ListRow title={t('s19.ceu')} value={ceuValue} left={<RowIcon name="book" />} chevron onPress={() => router.push(routes.ceu())} testID="more-ceu" />
          </ListGroup>
        </View>

        <View style={{ gap: 8 }}>
          <GroupLabel label={t('s19.money')} />
          <ListGroup>
            <ListRow title={t('s19.business')} left={<RowIcon name="user" />} chevron onPress={() => router.push(routes.business())} testID="more-business" />
            <ListRow
              title={t('s19.setAside')}
              value={v.setAside ?? undefined}
              left={<RowIcon name="percent" />}
              chevron
              onPress={() => router.push(routes.setAside())}
            />
          </ListGroup>
        </View>

        <View style={{ gap: 8 }}>
          <GroupLabel label={t('s19.app')} />
          <ListGroup>
            <ListRow title={t('s19.reminders')} left={<RowIcon name="bell" />} chevron onPress={() => router.push(routes.reminders())} />
            <ListRow
              title={t('s19.backup')}
              value={v.lastBackup ?? undefined}
              left={<RowIcon name="cloud" />}
              chevron
              onPress={() => router.push(routes.backup())}
              testID="more-backup"
            />
            <ListRow
              title={t('s19.appearance')}
              value={t(`s19.theme.${v.theme}`)}
              left={<RowIcon name="moon" />}
              chevron
              onPress={() => setAppearance(true)}
              testID="more-appearance"
            />
            {v.sampleLoaded ? (
              <ListRow title={t('s19.removeSample')} left={<RowIcon name="refresh" />} onPress={() => setAskRemove(true)} testID="more-remove-sample" />
            ) : (
              <ListRow
                title={t('s19.loadSample')}
                left={<RowIcon name="download" />}
                onPress={() => {
                  loadSampleNow();
                  showSnackbar({ message: t('s19.sampleLoaded') });
                }}
                testID="more-load-sample"
              />
            )}
            <ListRow title={t('s19.about')} left={<RowIcon name="shield" />} chevron onPress={() => router.push(routes.about())} />
            <ListRow title={t('s19.deleteAll')} danger left={<RowIcon name="trash" danger />} chevron onPress={() => router.push(routes.deleteAll())} testID="more-delete-all" />
          </ListGroup>
        </View>
      </Screen>

      <AppearanceSheet visible={appearance} value={v.theme} onClose={() => setAppearance(false)} />
      <ConfirmDialog
        visible={askRemove}
        title={t('s19.removeTitle')}
        body={t('s19.removeBody')}
        confirmLabel={t('s19.remove')}
        destructive
        onCancel={() => setAskRemove(false)}
        onConfirm={() => {
          setAskRemove(false);
          removeSampleNow();
          showSnackbar({ message: t('s19.sampleRemoved') });
        }}
      />
    </>
  );
}

function AppearanceSheet({ visible, value, onClose }: { visible: boolean; value: Theme; onClose: () => void }) {
  const { t } = useTranslation('system');
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('s19.appearance')}>
      <ListGroup>
        {THEMES.map((th) => (
          <ListRow
            key={th}
            title={t(`s19.theme.${th}`)}
            subtitle={th === 'system' ? t('s19.themeSystemHelp') : undefined}
            right={th === value ? <Icon name="check" size={22} color={colors.brand} /> : undefined}
            accessibilityLabel={`${t(`s19.theme.${th}`)}${th === value ? `, ${t('selected')}` : ''}`}
            onPress={() => {
              setThemePreference(th);
              onClose();
            }}
            testID={`theme-${th}`}
          />
        ))}
      </ListGroup>
    </Sheet>
  );
}
