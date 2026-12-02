/** S-09a Rates: Base rate (required, > 0), rates by assignment type ("Same as base" or own rate), Team rate. */
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ASSIGNMENT_TYPE_LABEL } from '@/domain';
import { ASSIGNMENT_TYPES, type AssignmentType } from '@/domain/types';
import { Card, MoneyField, SectionHeader, Switch, Txt } from '@/ui';

import type { PageProps } from '../SectionScreen';

export function RatesPage({ value, onChange, errors }: PageProps) {
  const { t } = useTranslation('agencies');
  const r = value.rules;
  const set = (rules: typeof r) => onChange({ ...value, rules });
  const setType = (type: AssignmentType, cents: number | undefined) => {
    const typeRatesCents = { ...r.typeRatesCents };
    if (cents === undefined) delete typeRatesCents[type];
    else typeRatesCents[type] = cents;
    set({ ...r, typeRatesCents });
  };

  return (
    <>
      <MoneyField
        label={t('s09a.base')}
        suffix={t('units.perHour')}
        cents={r.baseRateCents}
        onChangeCents={(c) => set({ ...r, baseRateCents: c ?? 0 })}
        error={errors.baseRate || null}
        testID="base-rate"
      />
      <View style={{ gap: 12 }}>
        <SectionHeader title={t('s09a.byType')} />
        <Txt variant="caption" color="inkMuted">
          {t('s09a.byTypeHelp')}
        </Txt>
        <Card>
          <View style={{ gap: 12 }}>
            {ASSIGNMENT_TYPES.map((type) => {
              const own = r.typeRatesCents[type];
              const same = own === undefined;
              return (
                <View key={type} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Txt variant="bodyStrong">{ASSIGNMENT_TYPE_LABEL[type]}</Txt>
                      <Txt variant="caption" color="inkMuted">
                        {same ? t('s09a.sameAsBase') : t('s09a.ownRate')}
                      </Txt>
                    </View>
                    <Switch
                      value={same}
                      accessibilityLabel={t('s09a.sameA11y', { type: ASSIGNMENT_TYPE_LABEL[type] })}
                      onChange={(v) => setType(type, v ? undefined : r.baseRateCents)}
                    />
                  </View>
                  {!same ? (
                    <MoneyField
                      label={t('s09a.typeRate', { type: ASSIGNMENT_TYPE_LABEL[type] })}
                      suffix={t('units.perHour')}
                      cents={own}
                      onChangeCents={(c) => setType(type, c ?? 0)}
                      error={errors[`type.${type}`] || null}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        </Card>
      </View>
      <MoneyField
        label={t('s09a.team')}
        optional
        suffix={t('units.perHour')}
        cents={r.teamRateCents}
        onChangeCents={(c) => set({ ...r, teamRateCents: c })}
        help={t('s09a.teamHelp')}
        error={errors.teamRate || null}
      />
    </>
  );
}
