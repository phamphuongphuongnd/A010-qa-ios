/** S-09b Hours: Minimum billed, Round actual time up to, and a live example with three sample lengths. */
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatDuration, formatHours } from '@/domain';
import { Card, ChoiceChips, FieldShell, Footnote, ListGroup, ListRow, Segmented, Txt } from '@/ui';

import { billedMinutes, hoursExample } from '../../summary';
import type { PageProps } from '../SectionScreen';

export const MINIMUM_CHOICES = [0, 30, 60, 90, 120, 150, 180, 240] as const;
export const ROUNDING_CHOICES = [0, 15, 30, 60] as const;
const SAMPLES = [70, 125, 200];

export function HoursPage({ value, onChange }: PageProps) {
  const { t } = useTranslation('agencies');
  const r = value.rules;
  const example = hoursExample(r.minimumMinutes, r.roundingMinutes);
  // A minimum not on the list (from an older profile) still shows as a choice.
  const minimums = (MINIMUM_CHOICES as readonly number[]).includes(r.minimumMinutes)
    ? [...MINIMUM_CHOICES]
    : [...MINIMUM_CHOICES, r.minimumMinutes].sort((a, b) => a - b);

  const vriChoices =
    r.vriMinimumMinutes === null || (MINIMUM_CHOICES as readonly number[]).includes(r.vriMinimumMinutes)
      ? [...MINIMUM_CHOICES]
      : [...MINIMUM_CHOICES, r.vriMinimumMinutes].sort((a, b) => a - b);

  return (
    <>
      <FieldShell label={t('s09b.minimum')}>
        <ChoiceChips
          accessibilityLabel={t('s09b.minimum')}
          options={minimums.map((m) => ({ value: String(m), label: m === 0 ? t('s09b.none') : `${Number((m / 60).toFixed(2))} h` }))}
          value={String(r.minimumMinutes)}
          onChange={(v) => onChange({ ...value, rules: { ...r, minimumMinutes: Number(v) } })}
        />
      </FieldShell>
      <FieldShell label={t('s09b.round')}>
        <ChoiceChips
          accessibilityLabel={t('s09b.round')}
          options={ROUNDING_CHOICES.map((m) => ({ value: String(m), label: m === 0 ? t('s09b.none') : t('s09b.minutes', { minutes: m }) }))}
          value={String(r.roundingMinutes)}
          onChange={(v) => onChange({ ...value, rules: { ...r, roundingMinutes: Number(v) as 0 | 15 | 30 | 60 } })}
        />
      </FieldShell>
      <FieldShell label={t('s09b.early')}>
        <Segmented<'actual' | 'booked'>
          accessibilityLabel={t('s09b.early')}
          options={[
            { value: 'actual', label: t('s09b.earlyActual') },
            { value: 'booked', label: t('s09b.earlyBooked') },
          ]}
          value={r.earlyFinish}
          onChange={(earlyFinish) => onChange({ ...value, rules: { ...r, earlyFinish } })}
        />
      </FieldShell>
      <Footnote>{r.earlyFinish === 'booked' ? t('s09b.earlyBookedHelp') : t('s09b.earlyActualHelp')}</Footnote>
      <FieldShell label={t('s09b.vriMinimum')}>
        <ChoiceChips
          accessibilityLabel={t('s09b.vriMinimum')}
          options={[
            { value: 'same', label: t('s09b.sameAsAbove') },
            ...vriChoices.map((m) => ({ value: String(m), label: m === 0 ? t('s09b.none') : `${Number((m / 60).toFixed(2))} h` })),
          ]}
          value={r.vriMinimumMinutes === null ? 'same' : String(r.vriMinimumMinutes)}
          onChange={(v) => onChange({ ...value, rules: { ...r, vriMinimumMinutes: v === 'same' ? null : Number(v) } })}
        />
      </FieldShell>
      <Footnote>{t('s09b.vriHelp')}</Footnote>
      <Card>
        <View style={{ gap: 6 }} accessibilityLiveRegion="polite">
          <Txt variant="headline">{example.title}</Txt>
          <Txt variant="callout" color="inkMuted">
            {example.steps}
          </Txt>
        </View>
      </Card>
      <ListGroup>
        {SAMPLES.map((m) => (
          <ListRow
            key={m}
            title={t('s09b.worked', { duration: formatDuration(m) })}
            value={formatHours(billedMinutes(m, r.minimumMinutes, r.roundingMinutes))}
          />
        ))}
      </ListGroup>
    </>
  );
}
