/**
 * S-09c Surcharges: After-hours (window + Whole job / Only hours in window), Weekend & holiday ("Edit holidays (11 on)"
 * → S-21), Short notice ("Offered less than … hours before start"). Each card has an on/off switch.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { RateProfile } from '@/domain/types';
import { routes } from '@/routes';
import { router } from '@/services/router';
import { Card, FieldShell, Segmented, Switch, TextButton, TimeField, Txt } from '@/ui';

import { AmountEditor } from '../../components/AmountEditor';
import { NumberField } from '../../components/NumberField';
import { TwoCol } from '../../components/TwoCol';
import { todayLocal, useHolidays } from '../../hooks';
import type { PageProps } from '../SectionScreen';

function SurchargeCard({ title, on, onToggle, children }: { title: string; on: boolean; onToggle: (v: boolean) => void; children: ReactNode }) {
  return (
    <Card>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt variant="headline" style={{ flex: 1 }}>
            {title}
          </Txt>
          <Switch value={on} onChange={onToggle} accessibilityLabel={title} />
        </View>
        {on ? children : null}
      </View>
    </Card>
  );
}

export function SurchargesPage({ value, onChange, errors }: PageProps) {
  const { t } = useTranslation('agencies');
  const r = value.rules;
  const set = (patch: Partial<RateProfile>) => onChange({ ...value, rules: { ...r, ...patch } });
  const holidays = useHolidays(Number(todayLocal().slice(0, 4)));
  const ah = r.afterHours;

  return (
    <>
      <SurchargeCard title={t('s09c.afterHours')} on={ah.enabled} onToggle={(enabled) => set({ afterHours: { ...ah, enabled } })}>
        <AmountEditor
          label={t('s09c.amount')}
          value={ah.amount}
          onChange={(amount) => set({ afterHours: { ...ah, amount } })}
          error={errors['afterHours.amount']}
        />
        <TwoCol>
          <TimeField label={t('s09c.from')} value={ah.fromMinute} onChange={(fromMinute) => set({ afterHours: { ...ah, fromMinute } })} />
          <TimeField
            label={t('s09c.to')}
            value={ah.toMinute}
            onChange={(toMinute) => set({ afterHours: { ...ah, toMinute } })}
            error={errors['afterHours.window'] || null}
          />
        </TwoCol>
        <FieldShell label={t('s09c.appliesTo')}>
          <Segmented<RateProfile['afterHours']['appliesTo']>
            stacked
            accessibilityLabel={t('s09c.appliesTo')}
            options={[
              { value: 'whole_job', label: t('s09c.wholeJob') },
              { value: 'hours_in_window', label: t('s09c.onlyHours') },
            ]}
            value={ah.appliesTo}
            onChange={(appliesTo) => set({ afterHours: { ...ah, appliesTo } })}
          />
        </FieldShell>
      </SurchargeCard>

      <SurchargeCard
        title={t('s09c.weekendHoliday')}
        on={r.weekendHoliday.enabled}
        onToggle={(enabled) => set({ weekendHoliday: { ...r.weekendHoliday, enabled } })}
      >
        <AmountEditor
          label={t('s09c.amount')}
          value={r.weekendHoliday.amount}
          onChange={(amount) => set({ weekendHoliday: { ...r.weekendHoliday, amount } })}
          error={errors['weekendHoliday.amount']}
        />
        <TextButton label={t('s09c.editHolidays', { count: holidays.enabledThisYear })} onPress={() => router.push(routes.reminders())} />
      </SurchargeCard>

      <SurchargeCard title={t('s09c.shortNotice')} on={r.shortNotice.enabled} onToggle={(enabled) => set({ shortNotice: { ...r.shortNotice, enabled } })}>
        <AmountEditor
          label={t('s09c.amount')}
          value={r.shortNotice.amount}
          onChange={(amount) => set({ shortNotice: { ...r.shortNotice, amount } })}
          error={errors['shortNotice.amount']}
        />
        <NumberField
          label={t('s09c.offeredLess')}
          suffix={t('units.hours')}
          value={r.shortNotice.underHours}
          onChangeValue={(h) => set({ shortNotice: { ...r.shortNotice, underHours: h ?? 0 } })}
          error={errors['shortNotice.hours'] || null}
        />
      </SurchargeCard>
    </>
  );
}
