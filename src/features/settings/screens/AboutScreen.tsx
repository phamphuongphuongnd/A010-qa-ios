/** S-23 Privacy & about (mockup 15): app + version "1.0.0 (1)", the privacy promises, Not tax or legal advice, links. */
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppIcon, Callout, Card, ListGroup, ListRow, NavBar, Screen, Txt } from '@/ui';

/**
 * Store links (product.md §10). Empty until Phase 4 writes the privacy page and a support address: the rows stay hidden
 * meanwhile (A008 pattern) — never a dead link.
 */
export const PRIVACY_POLICY_URL = '';
export const SUPPORT_EMAIL = '';

/** "1.0.0 (1)": store version + build number (A008 B-73). */
export function versionText(version: string | null | undefined, build: string | null | undefined): string {
  const v = version || '1.0.0';
  return build ? `${v} (${build})` : v;
}

export function AboutScreen() {
  const { t } = useTranslation('system');
  const version = versionText(Application.nativeApplicationVersion ?? Constants.expoConfig?.version, Application.nativeBuildVersion);
  return (
    <Screen header={<NavBar title={t('s23.title')} />}>
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 8 }}>
        <AppIcon size={72} />
        <Txt variant="title">{t('s23.appName')}</Txt>
        <Txt variant="callout" color="inkMuted" testID="about-version">
          {t('s23.version', { version })}
        </Txt>
      </View>
      <Card>
        <View style={{ gap: 12 }}>
          <Txt>{t('s23.data')}</Txt>
          <Txt>{t('s23.consumers')}</Txt>
        </View>
      </Card>
      <Callout tone="neutral" icon="info">
        {t('s23.advice')}
      </Callout>
      {PRIVACY_POLICY_URL || SUPPORT_EMAIL ? (
        <ListGroup>
          {PRIVACY_POLICY_URL ? <ListRow title={t('s23.privacy')} chevron onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} /> : null}
          {SUPPORT_EMAIL ? <ListRow title={t('s23.contact')} value={SUPPORT_EMAIL} chevron onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} /> : null}
        </ListGroup>
      ) : null}
    </Screen>
  );
}
