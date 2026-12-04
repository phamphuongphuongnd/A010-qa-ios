/**
 * S-03 "Special terms" card (agency jobs): terms agreed for this one job — an hourly rate that replaces the agency's, or a
 * flat fee for the service. Collapsed until opened, open from the start when the job already has terms. The flat fee wins
 * when both are filled (engine: billFlat ignores hours, rate and Surcharges).
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatRate, formatUsd } from '@/domain';
import { t } from '@/i18n';
import { font, useTheme } from '@/theme';
import { Icon, MoneyField, Txt } from '@/ui';

import { FormCard } from './components';

export interface SpecialTermsProps {
  rateOverrideCents: number | null;
  flatFeeCents: number | null;
  onChange: (patch: { rateOverrideCents?: number | null; flatFeeCents?: number | null }) => void;
  /** Short agency name for the help line ("Lakeside’s rate"). */
  agencyShort: string;
  disabled?: boolean;
}

export const hasTerms = (d: { rateOverrideCents: number | null; flatFeeCents: number | null }) =>
  (d.rateOverrideCents ?? 0) > 0 || (d.flatFeeCents ?? 0) > 0;

/** "Flat fee $300.00" / "$90.00/h for this job" — what the collapsed header says; null without terms. */
export function termsSummary(d: { rateOverrideCents: number | null; flatFeeCents: number | null }): string | null {
  if ((d.flatFeeCents ?? 0) > 0) return t('jobs:terms.summaryFlat', { amount: formatUsd(d.flatFeeCents ?? 0) });
  if ((d.rateOverrideCents ?? 0) > 0) return t('jobs:terms.summaryRate', { rate: formatRate(d.rateOverrideCents ?? 0) });
  return null;
}

export function SpecialTermsCard({ rateOverrideCents, flatFeeCents, onChange, agencyShort, disabled }: SpecialTermsProps) {
  const { colors, space } = useTheme();
  // Open from the start when the job already has terms (edit / duplicate); the user's own toggle wins after that.
  const [open, setOpen] = useState(() => hasTerms({ rateOverrideCents, flatFeeCents }));
  const summary = termsSummary({ rateOverrideCents, flatFeeCents });
  const both = (rateOverrideCents ?? 0) > 0 && (flatFeeCents ?? 0) > 0;
  return (
    <FormCard>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={t('jobs:terms.title')}
        accessibilityHint={open ? t('jobs:terms.collapseA11y') : t('jobs:terms.expandA11y')}
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 10 }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Txt style={font(600, 16, 22)}>{t('jobs:terms.title')}</Txt>
          <Txt style={[font(400, 13, 18), { color: summary ? colors.ink : colors.inkMuted }]}>{summary ?? t('jobs:terms.empty')}</Txt>
        </View>
        <Icon name={open ? 'chev-d' : 'chev-r'} size={20} color={colors.inkMuted} />
      </Pressable>
      {open ? (
        <View style={{ gap: space[3], paddingHorizontal: 16, paddingBottom: 16 }}>
          <MoneyField
            label={t('jobs:terms.rate')}
            optional
            cents={rateOverrideCents}
            onChangeCents={(c) => onChange({ rateOverrideCents: c })}
            help={t('jobs:terms.rateHelp', { agency: agencyShort })}
            disabled={disabled}
          />
          <MoneyField
            label={t('jobs:terms.flat')}
            optional
            cents={flatFeeCents}
            onChangeCents={(c) => onChange({ flatFeeCents: c })}
            help={both ? t('jobs:terms.flatWins') : t('jobs:terms.flatHelp')}
            disabled={disabled}
          />
          <Txt style={[font(400, 13, 18), { color: colors.inkMuted }]}>{t('jobs:terms.footnote')}</Txt>
        </View>
      ) : null}
    </FormCard>
  );
}
