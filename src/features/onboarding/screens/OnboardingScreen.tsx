/**
 * S-01 Onboarding (mockup design/html/01-s-01-onboarding.html): 3 pages with an illustration made of real UI parts,
 * "Skip" (pages 1–2) → page 3, "Next", then "Set up my first agency" / "Explore with sample data".
 */
import { useEffect, useReducer, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { AgencyName, Button, ButtonBar, Card, Icon, InvoiceRow, ListGroup, Screen, StatusChip, TextButton, Txt, type IconName } from '@/ui';

import { finishOnboardingNow } from '../hooks';
import { LAST_PAGE, ONBOARDING_PAGES, PAGE_KEYS, onboardingReducer, showsSkip, type OnboardingPage } from '../onboarding';

export function OnboardingScreen() {
  const { t } = useTranslation('system');
  const [page, dispatch] = useReducer(onboardingReducer, 0 as OnboardingPage);
  const [busy, setBusy] = useState<false | 'agency' | 'sample'>(false);
  const key = PAGE_KEYS[page];

  // Android back: previous page (page 1 leaves the app as usual).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 0) return false;
      dispatch({ type: 'back' });
      return true;
    });
    return () => sub.remove();
  }, [page]);

  const finish = (choice: 'first_agency' | 'sample') => {
    if (busy) return;
    setBusy(choice === 'sample' ? 'sample' : 'agency');
    // Let the spinner draw before the (synchronous) sample load.
    setTimeout(() => {
      try {
        finishOnboardingNow(choice);
      } finally {
        setBusy(false);
      }
    }, 0);
  };

  const footer =
    page < LAST_PAGE ? (
      <ButtonBar>
        <Button label={t('s01.next')} block onPress={() => dispatch({ type: 'next' })} testID="onboarding-next" />
      </ButtonBar>
    ) : (
      <ButtonBar>
        <Button label={t('s01.setUp')} block loading={busy === 'agency'} disabled={!!busy} onPress={() => finish('first_agency')} testID="onboarding-agency" />
        <Button
          variant="secondary"
          label={t('s01.explore')}
          block
          loading={busy === 'sample'}
          disabled={!!busy}
          onPress={() => finish('sample')}
          testID="onboarding-sample"
        />
      </ButtonBar>
    );

  return (
    <Screen
      footer={footer}
      header={
        <View style={styles.top}>
          {showsSkip(page) ? <TextButton label={t('s01.skip')} onPress={() => dispatch({ type: 'skip' })} testID="onboarding-skip" /> : null}
        </View>
      }
    >
      <View style={styles.art}>{page === 0 ? <RulesArt /> : page === 1 ? <JobArt /> : <PrivacyArt />}</View>
      <View style={{ gap: 12 }}>
        <Txt variant="display" accessibilityRole="header">
          {t(`s01.pages.${key}.title`)}
        </Txt>
        <Txt variant="body" color="inkMuted">
          {t(`s01.pages.${key}.body`)}
        </Txt>
        {page === LAST_PAGE ? (
          <Txt variant="callout" weight={600}>
            {t('s01.notTaxAdvice')}
          </Txt>
        ) : null}
      </View>
      <Dots page={page} />
    </Screen>
  );
}

function Dots({ page }: { page: OnboardingPage }) {
  const { t } = useTranslation('system');
  const { colors } = useTheme();
  return (
    <View
      style={styles.dots}
      accessible
      accessibilityLabel={t('s01.pageOf', { page: page + 1, count: ONBOARDING_PAGES })}
    >
      {Array.from({ length: ONBOARDING_PAGES }, (_, i) => (
        <View key={i} style={[styles.dot, { backgroundColor: i === page ? colors.brand : colors.lineStrong, width: i === page ? 24 : 8 }]} />
      ))}
    </View>
  );
}

/** Page 1: three agencies, each with its own rules. */
function RulesArt() {
  const { t } = useTranslation('system');
  const rows = [
    { name: t('s01.art.lakeside'), color: 'blue', lines: [t('s01.art.lakeside1'), t('s01.art.lakeside2')] },
    { name: t('s01.art.metro'), color: 'purple', lines: [t('s01.art.metro1'), t('s01.art.metro2')] },
    { name: t('s01.art.bridge'), color: 'orange', lines: [t('s01.art.bridge1'), t('s01.art.bridge2')] },
  ];
  return (
    <View style={{ gap: 8 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {rows.map((r) => (
        <Card key={r.name}>
          <AgencyName name={r.name} color={r.color} />
          {r.lines.map((l) => (
            <Txt key={l} variant="caption" color="inkMuted" style={{ marginTop: 2 }}>
              {l}
            </Txt>
          ))}
        </Card>
      ))}
    </View>
  );
}

/** Page 2: a completed job → its agency's invoice. */
function JobArt() {
  const { t } = useTranslation('system');
  return (
    <View style={{ gap: 8 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Card>
        <View style={styles.between}>
          <AgencyName name={t('s01.art.lakeside')} color="blue" style={{ flexShrink: 1 }} />
          <Txt variant="headline">{t('s01.art.jobAmount')}</Txt>
        </View>
        <Txt variant="caption" color="inkMuted" style={{ marginTop: 4 }}>
          {t('s01.art.jobWhen')}
        </Txt>
        <View style={[styles.between, { marginTop: 8 }]}>
          <StatusChip status="completed" />
          <Txt variant="caption" color="inkMuted">
            {t('s01.art.jobBilled')}
          </Txt>
        </View>
      </Card>
      <Txt variant="caption" color="inkMuted" align="center">
        {t('s01.art.added')}
      </Txt>
      <ListGroup>
        <InvoiceRow title={t('s01.art.invoice')} amount={t('s01.art.invoiceAmount')} status="ready_to_send" />
      </ListGroup>
    </View>
  );
}

/** Page 3: what Terpbook never does. */
function PrivacyArt() {
  const { t } = useTranslation('system');
  const { colors, radius } = useTheme();
  const pills: { icon: IconName; label: string }[] = [
    { icon: 'user', label: t('s01.art.noAccount') },
    { icon: 'x', label: t('s01.art.noAds') },
    { icon: 'shield', label: t('s01.art.noTracking') },
    { icon: 'lock', label: t('s01.art.onPhone') },
  ];
  return (
    <View style={styles.pills}>
      {pills.map((p) => (
        <View key={p.label} style={[styles.pill, { backgroundColor: colors.brandSoft, borderRadius: radius.pill }]}>
          <Icon name={p.icon} size={18} color={colors.onBrandSoft} />
          <Txt variant="label" style={{ color: colors.onBrandSoft }}>
            {p.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { minHeight: 52, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 8 },
  art: { minHeight: 220, justifyContent: 'center', paddingTop: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center' },
  dot: { height: 8, borderRadius: 4 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14, minHeight: 44 },
});
