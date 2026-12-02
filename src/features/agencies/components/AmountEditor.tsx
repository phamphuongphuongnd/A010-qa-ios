/** S-09c surcharge "Amount" + "$/h" / "%" switch; the other unit's value is kept while the page is open. */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SurchargeAmount } from '@/domain/types';
import { MoneyField, Segmented } from '@/ui';

import { NumberField } from './NumberField';
import { TwoCol } from './TwoCol';

export function AmountEditor({ value, onChange, error, label }: { value: SurchargeAmount; onChange: (a: SurchargeAmount) => void; error?: string; label: string }) {
  const { t } = useTranslation('agencies');
  const [kept, setKept] = useState<{ cents: number; percent: number }>({
    cents: value.unit === 'per_hour' ? value.cents : 1000,
    percent: value.unit === 'percent' ? value.percent : 25,
  });
  const switchUnit = (unit: SurchargeAmount['unit']) => {
    if (unit === value.unit) return;
    onChange(unit === 'per_hour' ? { unit, cents: kept.cents } : { unit, percent: kept.percent });
  };
  return (
    <TwoCol base={120}>
      {value.unit === 'per_hour' ? (
        <MoneyField
          label={label}
          cents={value.cents}
          onChangeCents={(c) => {
            setKept((k) => ({ ...k, cents: c ?? 0 }));
            onChange({ unit: 'per_hour', cents: c ?? 0 });
          }}
          error={error || null}
        />
      ) : (
        <NumberField
          label={label}
          suffix="%"
          decimals={2}
          max={100}
          value={value.percent}
          onChangeValue={(p) => {
            setKept((k) => ({ ...k, percent: p ?? 0 }));
            onChange({ unit: 'percent', percent: p ?? 0 });
          }}
          error={error || null}
        />
      )}
      <Segmented<SurchargeAmount['unit']>
        accessibilityLabel={t('s09c.unit')}
        options={[
          { value: 'per_hour', label: t('s09c.perHour') },
          { value: 'percent', label: t('s09c.percent') },
        ]}
        value={value.unit}
        onChange={switchUnit}
        style={{ marginTop: 26 }}
      />
    </TwoCol>
  );
}
