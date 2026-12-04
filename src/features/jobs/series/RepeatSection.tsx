/**
 * S-03 "Repeat" (new Upcoming agency job): "Does not repeat" until switched on; then weekday chips, every 1 or 2 weeks,
 * the end (a date or a number of jobs), "Skip holidays" and a live summary of what Save will add. Controlled by the
 * form: `value` null = does not repeat. The jobs themselves are made by services/jobSeries.ts.
 */
import { View } from 'react-native';

import { addDays, dayOfWeek, formatDayDate, formatLongDate, formatShortDate, type LocalDate } from '@/domain';

import { t } from '@/i18n';
import { useTheme } from '@/theme';
import { Callout, ChoiceChips, DateField, Segmented, Stepper, SwitchRow, Txt } from '@/ui';

import { FormCard } from '../components';
import { DEFAULT_REPEAT, DEFAULT_REPEAT_DAYS, MAX_SERIES_JOBS, seriesOf, type RepeatState } from './series';

export { seriesOf, type RepeatState };

/** Monday first, as on the calendar. */
const DAYS = [
  { dow: 1, key: 'mon' },
  { dow: 2, key: 'tue' },
  { dow: 3, key: 'wed' },
  { dow: 4, key: 'thu' },
  { dow: 5, key: 'fri' },
  { dow: 6, key: 'sat' },
  { dow: 0, key: 'sun' },
] as const;

/** "Dec 7", or "Dec 7, 2026" when the two ends are in different years. */
const dateText = (d: LocalDate, other: LocalDate) => (d.slice(0, 4) === other.slice(0, 4) ? formatShortDate(d) : formatLongDate(d));

export interface RepeatSectionProps {
  /** The form's Date: the first day of the series. */
  date: LocalDate;
  holidays: ReadonlySet<LocalDate>;
  value: RepeatState | null;
  onChange: (next: RepeatState | null) => void;
}

export function RepeatSection({ date, holidays, value, onChange }: RepeatSectionProps) {
  const { space } = useTheme();
  const on = value !== null;
  const set = (patch: Partial<RepeatState>) => value && onChange({ ...value, ...patch });
  const result = value ? seriesOf(value, date, holidays) : null;
  const days = value?.weekdays ?? [dayOfWeek(date)];
  const first = result?.dates[0];
  const last = result?.dates[result.dates.length - 1];

  return (
    <FormCard>
      <SwitchRow
        title={t('jobs:repeat.title')}
        subtitle={on ? t('jobs:repeat.on') : t('jobs:repeat.off')}
        value={on}
        onChange={(v) => onChange(v ? { ...DEFAULT_REPEAT } : null)}
      />
      {value ? (
        <View style={{ gap: space[3], padding: space[3], paddingTop: space[1] }}>
          <View style={{ gap: 6 }}>
            <Txt variant="label">{t('jobs:repeat.repeatOn')}</Txt>
            <ChoiceChips
              accessibilityLabel={t('jobs:repeat.repeatOn')}
              options={DAYS.map((d) => ({ value: String(d.dow), label: t(`jobs:repeat.days.${d.key}`) }))}
              values={days.map(String)}
              onToggle={(v, add) => set({ weekdays: add ? [...days, Number(v)] : days.filter((d) => d !== Number(v)) })}
            />
          </View>

          <Segmented
            accessibilityLabel={t('jobs:repeat.every')}
            options={[
              { value: '1', label: t('jobs:repeat.everyWeek') },
              { value: '2', label: t('jobs:repeat.everyTwoWeeks') },
            ]}
            value={String(value.everyWeeks)}
            onChange={(v) => set({ everyWeeks: v === '2' ? 2 : 1 })}
          />

          <View style={{ gap: 6 }}>
            <Txt variant="label">{t('jobs:repeat.ends')}</Txt>
            <Segmented
              accessibilityLabel={t('jobs:repeat.ends')}
              options={[
                { value: 'until', label: t('jobs:repeat.endsOnDate') },
                { value: 'count', label: t('jobs:repeat.endsAfter') },
              ]}
              value={value.endKind}
              onChange={(endKind) => set({ endKind })}
            />
          </View>
          {value.endKind === 'until' ? (
            <DateField
              label={t('jobs:repeat.lastDay')}
              value={value.until ?? addDays(date, DEFAULT_REPEAT_DAYS)}
              onChange={(until) => set({ until })}
              minimumDate={date}
            />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Txt variant="label">{t('jobs:repeat.countLabel')}</Txt>
              <Stepper
                label={t('jobs:repeat.countLabel')}
                value={Math.min(value.count, MAX_SERIES_JOBS)}
                onChange={(count) => set({ count })}
                min={1}
                max={MAX_SERIES_JOBS}
                format={(n) => t('jobs:repeat.countFormat', { count: n })}
              />
            </View>
          )}

          <SwitchRow
            title={t('jobs:repeat.skipHolidays')}
            subtitle={t('jobs:repeat.skipHolidaysHelp')}
            value={value.skipHolidays}
            onChange={(skipHolidays) => set({ skipHolidays })}
          />

          {result?.error ? (
            <Txt variant="caption" color="danger" accessibilityLiveRegion="polite">
              {t(`jobs:repeat.errors.${result.error}`)}
            </Txt>
          ) : first && last && result ? (
            <View style={{ gap: 2 }} accessibilityLiveRegion="polite">
              <Txt weight={600}>
                {t('jobs:repeat.summary', { count: result.dates.length, from: dateText(first, last), to: dateText(last, first) })}
              </Txt>
              <Txt variant="caption" color="inkMuted">
                {t('jobs:repeat.firstLast', { first: formatDayDate(first), last: formatDayDate(last) })}
                {result.skippedHolidays > 0 ? ` · ${t('jobs:repeat.skipped', { count: result.skippedHolidays })}` : ''}
              </Txt>
              {result.truncated ? (
                <Callout tone="warn" icon="alert">
                  {t('jobs:repeat.truncated', { max: MAX_SERIES_JOBS, last: formatShortDate(last) })}
                </Callout>
              ) : null}
              <Txt variant="caption" color="inkMuted">
                {t('jobs:repeat.note')}
              </Txt>
            </View>
          ) : null}
        </View>
      ) : null}
    </FormCard>
  );
}
