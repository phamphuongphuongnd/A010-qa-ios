/** S-09e Travel & expenses: mileage ($/mi, free miles, round trip / one way), travel time, parking & tolls default. */
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { RateProfile } from '@/domain/types';
import { Card, ChoiceChips, FieldShell, MoneyField, Segmented, SwitchRow } from '@/ui';

import { NumberField } from '../../components/NumberField';
import type { PageProps } from '../SectionScreen';

export function TravelPage({ value, onChange, errors }: PageProps) {
  const { t } = useTranslation('agencies');
  const r = value.rules;
  const set = (patch: Partial<RateProfile>) => onChange({ ...value, rules: { ...r, ...patch } });
  const m = r.mileage;
  const tt = r.travelTime;
  const pay = tt.pay;

  return (
    <>
      <Card>
        <View style={{ gap: 12 }}>
          <SwitchRow title={t('s09e.mileage')} value={m.enabled} onChange={(enabled) => set({ mileage: { ...m, enabled } })} />
          {m.enabled ? (
            <>
              <MoneyField
                label={t('s09e.perMile')}
                cents={m.perMileCents}
                onChangeCents={(c) => set({ mileage: { ...m, perMileCents: c ?? 0 } })}
                error={errors.perMile || null}
              />
              <NumberField
                label={t('s09e.freeMiles')}
                suffix={t('units.mi')}
                value={m.freeMiles}
                onChangeValue={(v) => set({ mileage: { ...m, freeMiles: v ?? 0 } })}
              />
              <FieldShell label={t('s09e.entry')}>
                <Segmented<RateProfile['mileage']['entry']>
                  accessibilityLabel={t('s09e.entry')}
                  options={[
                    { value: 'round_trip', label: t('s09e.roundTrip') },
                    { value: 'one_way', label: t('s09e.oneWay') },
                  ]}
                  value={m.entry}
                  onChange={(entry) => set({ mileage: { ...m, entry } })}
                />
              </FieldShell>
            </>
          ) : null}
        </View>
      </Card>

      <Card>
        <View style={{ gap: 12 }}>
          <SwitchRow title={t('s09e.travelTime')} subtitle={t('s09e.travelTimeHelp')} value={tt.enabled} onChange={(enabled) => set({ travelTime: { ...tt, enabled } })} />
          {tt.enabled ? (
            <>
              <NumberField
                label={t('s09e.freeMinutes')}
                suffix={t('units.min')}
                value={tt.freeMinutes}
                onChangeValue={(v) => set({ travelTime: { ...tt, freeMinutes: v ?? 0 } })}
              />
              <FieldShell label={t('s09e.travelRound')}>
                <ChoiceChips
                  accessibilityLabel={t('s09e.travelRound')}
                  options={([0, 15, 30, 60] as const).map((m) => ({
                    value: String(m),
                    label: m === 0 ? t('s09e.travelRoundNone') : `${m} min`,
                  }))}
                  value={String(tt.roundingMinutes)}
                  onChange={(v) => set({ travelTime: { ...tt, roundingMinutes: Number(v) as 0 | 15 | 30 | 60 } })}
                />
              </FieldShell>
              <SwitchRow
                title={t('s09e.travelToward')}
                subtitle={t('s09e.travelTowardHelp')}
                value={r.travelCountsTowardMinimum}
                onChange={(travelCountsTowardMinimum) => set({ travelCountsTowardMinimum })}
              />
              <FieldShell label={t('s09e.payAs')}>
                <Segmented<'percent_of_rate' | 'per_hour'>
                  accessibilityLabel={t('s09e.payAs')}
                  options={[
                    { value: 'percent_of_rate', label: t('s09e.percentOfRate') },
                    { value: 'per_hour', label: t('s09e.perHour') },
                  ]}
                  value={pay.unit}
                  onChange={(unit) =>
                    set({ travelTime: { ...tt, pay: unit === 'per_hour' ? { unit, cents: Math.round(r.baseRateCents / 2) } : { unit, percent: 50 } } })
                  }
                />
              </FieldShell>
              {pay.unit === 'percent_of_rate' ? (
                <NumberField
                  label={t('s09e.percentOfRate')}
                  suffix="%"
                  decimals={2}
                  max={100}
                  value={pay.percent}
                  onChangeValue={(p) => set({ travelTime: { ...tt, pay: { unit: 'percent_of_rate', percent: p ?? 0 } } })}
                  error={errors.travelPay || null}
                />
              ) : (
                <MoneyField
                  label={t('s09e.perHour')}
                  suffix={t('units.perHour')}
                  cents={pay.cents}
                  onChangeCents={(c) => set({ travelTime: { ...tt, pay: { unit: 'per_hour', cents: c ?? 0 } } })}
                  error={errors.travelPay || null}
                />
              )}
            </>
          ) : null}
        </View>
      </Card>

      <SwitchRow
        title={t('s09e.reimburse')}
        subtitle={t('s09e.reimburseHelp')}
        value={r.reimburseParkingTollsByDefault}
        onChange={(reimburseParkingTollsByDefault) => set({ reimburseParkingTollsByDefault })}
      />
    </>
  );
}
