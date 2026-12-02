/**
 * S-09 "Try a job" (Rule preview): type, date, start / end, miles, Team, outcome (+ notice) → the live result with
 * the real engine, and "See the full breakdown" (the S-06 explanation rows). Nothing is saved.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ASSIGNMENT_TYPE_LABEL, formatUsd } from '@/domain';
import { ASSIGNMENT_TYPES, type LocalDate, type RateProfile } from '@/domain/types';
import {
  BillingBreakdown,
  Card,
  ChoiceChips,
  DateField,
  LiveTotal,
  MilesField,
  Segmented,
  SwitchRow,
  TextButton,
  TimeField,
  Txt,
  type BillingStep,
} from '@/ui';

import { initialPreview, runPreview, type PreviewOutcome, type PreviewResult, type PreviewState } from '../preview';
import { NumberField } from './NumberField';
import { TwoCol } from './TwoCol';

export function breakdownSteps(result: PreviewResult): BillingStep[] {
  const rows = result.explanation.rows.filter((r) => r.kind !== 'total');
  return rows.map((r, i) => ({
    text: r.text,
    icon: r.kind === 'line' ? 'check' : r.kind === 'note' ? 'info' : i === 0 ? 'clock' : 'arrow-r',
    value: r.amountCents !== undefined ? formatUsd(r.amountCents) : undefined,
    calc: r.kind === 'line' && i > 0 && rows[i - 1].kind !== 'line',
  }));
}

export function RulePreview({
  rules,
  holidays,
  today,
  agencyName,
}: {
  rules: RateProfile;
  holidays: ReadonlySet<LocalDate>;
  today: LocalDate;
  agencyName: string;
}) {
  const { t } = useTranslation('agencies');
  const [s, setS] = useState<PreviewState>(() => initialPreview(today, rules));
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<PreviewState>) => setS((p) => ({ ...p, ...patch }));
  const result = runPreview(s, rules, holidays, agencyName);

  return (
    <Card>
      <View style={{ gap: 12 }}>
        <Txt variant="caption" color="inkMuted">
          {t('preview.help')}
        </Txt>
        <ChoiceChips
          accessibilityLabel={t('preview.type')}
          options={ASSIGNMENT_TYPES.map((v) => ({ value: v, label: ASSIGNMENT_TYPE_LABEL[v] }))}
          value={s.type}
          onChange={(type) => set({ type })}
        />
        <DateField label={t('preview.date')} value={s.date} onChange={(date) => set({ date })} />
        <TwoCol>
          <TimeField label={t('preview.start')} value={s.start} onChange={(start) => set({ start })} />
          <TimeField label={t('preview.end')} value={s.end} onChange={(end) => set({ end })} />
        </TwoCol>
        <MilesField label={t('preview.miles')} optional tenths={s.milesTenths} onChangeTenths={(milesTenths) => set({ milesTenths })} />
        <SwitchRow title={t('preview.team')} value={s.team} onChange={(team) => set({ team })} />
        <Segmented<PreviewOutcome>
          accessibilityLabel={t('preview.outcome')}
          options={[
            { value: 'completed', label: t('preview.completed') },
            { value: 'cancelled', label: t('preview.cancelled') },
            { value: 'no_show', label: t('preview.noShow') },
          ]}
          value={s.outcome}
          onChange={(outcome) => set({ outcome })}
        />
        {s.outcome === 'cancelled' ? (
          <NumberField
            label={t('preview.notice')}
            suffix={t('units.hours')}
            decimals={1}
            value={s.noticeHours}
            onChangeValue={(noticeHours) => set({ noticeHours })}
          />
        ) : null}
        {result ? (
          <LiveTotal value={result.total} muted={!result.billing.billable}>
            {result.lines.join('\n')}
          </LiveTotal>
        ) : (
          <Txt variant="callout" color="danger">
            {t('preview.tooLong')}
          </Txt>
        )}
        {result && result.billing.billable ? (
          <>
            <TextButton label={open ? t('preview.hideBreakdown') : t('preview.seeBreakdown')} onPress={() => setOpen((o) => !o)} testID="preview-breakdown" />
            {open ? <BillingBreakdown steps={breakdownSteps(result)} total={result.total} /> : null}
          </>
        ) : null}
      </View>
    </Card>
  );
}
