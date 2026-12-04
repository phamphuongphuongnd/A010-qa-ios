/**
 * S-09d Cancellations: up to 4 tiers, longest notice first ("Notice of at least [48] h → pays [0] %"), the last one
 * always "Less than … h"; "+ Add tier"; No-show percent; "Pay travel on late cancellations".
 */
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, FieldShell, Footnote, IconButton, SectionHeader, Segmented, SwitchRow, Txt } from '@/ui';

import { NumberField } from '../../components/NumberField';
import { TwoCol } from '../../components/TwoCol';
import { addTier, lastBandHours, removeTier, setTier } from '../../tiers';
import { MAX_TIERS } from '../../validate';
import type { PageProps } from '../SectionScreen';

export function CancellationsPage({ value, onChange, errors }: PageProps) {
  const { t } = useTranslation('agencies');
  const r = value.rules;
  const tiers = r.cancellationTiers;
  const setTiers = (cancellationTiers: typeof tiers) => onChange({ ...value, rules: { ...r, cancellationTiers } });
  const lastHours = lastBandHours(tiers);

  return (
    <>
      <View style={{ gap: 12 }}>
        <SectionHeader title={t('s09d.tiers')} />
        {tiers.map((tier, i) => {
          const last = i === tiers.length - 1;
          return (
            <Card key={i}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <TwoCol base={120}>
                    {last ? (
                      <View style={{ minHeight: 48, justifyContent: 'center', paddingTop: 26 }}>
                        <Txt variant="bodyStrong">{lastHours == null ? t('s09d.anyNotice') : t('s09d.lessThan', { hours: lastHours })}</Txt>
                      </View>
                    ) : (
                      <NumberField
                        label={t('s09d.atLeast')}
                        suffix={t('units.h')}
                        value={tier.minNoticeHours}
                        onChangeValue={(h) => setTiers(setTier(tiers, i, { minNoticeHours: h ?? 0 }))}
                        error={errors[`tier.${i}.hours`] || null}
                        testID={`tier-${i}-hours`}
                      />
                    )}
                    <NumberField
                      label={t('s09d.pays')}
                      suffix="%"
                      max={999}
                      value={tier.percent}
                      onChangeValue={(p) => setTiers(setTier(tiers, i, { percent: p ?? 0 }))}
                      error={errors[`tier.${i}.percent`] || null}
                      testID={`tier-${i}-percent`}
                    />
                  </TwoCol>
                </View>
                {!last ? (
                  <View style={{ paddingTop: 26 }}>
                    <IconButton icon="trash" accessibilityLabel={t('s09d.removeTier')} onPress={() => setTiers(removeTier(tiers, i))} />
                  </View>
                ) : null}
              </View>
            </Card>
          );
        })}
        {errors.tiers ? (
          <Txt variant="caption" color="danger">
            {errors.tiers}
          </Txt>
        ) : null}
        <Button
          variant="ghost"
          icon="plus"
          label={t('s09d.addTier')}
          disabled={tiers.length >= MAX_TIERS}
          onPress={() => setTiers(addTier(tiers))}
          testID="add-tier"
        />
        <Footnote>{t('s09d.help', { max: MAX_TIERS })}</Footnote>
      </View>
      <FieldShell label={t('s09d.clock')}>
        <Segmented<'calendar' | 'weekdays'>
          accessibilityLabel={t('s09d.clock')}
          options={[
            { value: 'calendar', label: t('s09d.clockCalendar') },
            { value: 'weekdays', label: t('s09d.clockWeekdays') },
          ]}
          value={r.cancellationClock}
          onChange={(cancellationClock) => onChange({ ...value, rules: { ...r, cancellationClock } })}
        />
      </FieldShell>
      <Footnote>{r.cancellationClock === 'weekdays' ? t('s09d.clockWeekdaysHelp') : t('s09d.clockCalendarHelp')}</Footnote>
      <NumberField
        label={t('s09d.noShow')}
        suffix={t('s09d.ofBooked')}
        max={999}
        value={r.noShowPercent}
        onChangeValue={(p) => onChange({ ...value, rules: { ...r, noShowPercent: p ?? 0 } })}
        error={errors.noShow || null}
      />
      <SwitchRow
        title={t('s09d.payTravel')}
        subtitle={r.payTravelOnLateCancel ? t('s09d.payTravelOn') : t('s09d.payTravelOff')}
        value={r.payTravelOnLateCancel}
        onChange={(payTravelOnLateCancel) => onChange({ ...value, rules: { ...r, payTravelOnLateCancel } })}
      />
    </>
  );
}
