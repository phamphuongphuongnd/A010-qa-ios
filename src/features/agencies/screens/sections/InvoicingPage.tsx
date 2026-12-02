/**
 * S-09f Invoicing: "This agency uses its own portal", Billing cycle (sheet: Per job / Weekly + start day / Every 2 weeks
 * + anchor date / Twice a month / Monthly), Payment terms (Net 7…60 / Custom), prefix + next number (hidden for a
 * portal agency), default invoice note, "Remind me when a period ends".
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { invoiceNumber, mondayOf, WEEKDAY_NAMES } from '@/domain';
import type { BillingCycle, RateProfile } from '@/domain/types';
import { useTheme } from '@/theme';
import { Button, Callout, Icon, ChoiceChips, DateField, FieldShell, ListGroup, ListRow, SelectField, Sheet, SwitchRow, TextField, Txt } from '@/ui';

import { NumberField } from '../../components/NumberField';
import { TwoCol } from '../../components/TwoCol';
import { todayLocal } from '../../hooks';
import { cycleLabel } from '../../summary';
import type { PageProps } from '../SectionScreen';

export const NET_CHOICES = [7, 15, 30, 45, 60] as const;
const CYCLE_KINDS: BillingCycle['kind'][] = ['per_job', 'weekly', 'biweekly', 'semi_monthly', 'monthly'];

/** A cycle of `kind`, keeping the current day / anchor when there is one. */
export function cycleOfKind(kind: BillingCycle['kind'], current: BillingCycle, today: string): BillingCycle {
  if (kind === current.kind) return current;
  switch (kind) {
    case 'weekly':
      return { kind, weekStartsOn: 1 };
    case 'biweekly':
      return { kind, anchorDate: mondayOf(today) };
    default:
      return { kind };
  }
}

export function InvoicingPage({ value, onChange, errors }: PageProps) {
  const { t } = useTranslation('agencies');
  const r = value.rules;
  const b = r.billing;
  const setBilling = (patch: Partial<RateProfile['billing']>) => onChange({ ...value, rules: { ...r, billing: { ...b, ...patch } } });
  const [cycleOpen, setCycleOpen] = useState(false);
  const [custom, setCustom] = useState(!(NET_CHOICES as readonly number[]).includes(b.netDays));

  return (
    <>
      <View style={{ gap: 8 }}>
        <SwitchRow title={t('s09f.portal')} value={value.isPortal} onChange={(isPortal) => onChange({ ...value, isPortal })} />
        <Callout tone="brand" icon="portal">
          {t('s09f.portalHelp')}
        </Callout>
      </View>

      <SelectField label={t('s09f.cycle')} value={cycleLabel(b.cycle)} onPress={() => setCycleOpen(true)} />

      <View style={{ gap: 8 }}>
        <FieldShell label={t('s09f.terms')}>
          <ChoiceChips
            accessibilityLabel={t('s09f.terms')}
            options={[...NET_CHOICES.map((n) => ({ value: String(n), label: t('summary.net', { days: n }) })), { value: 'custom', label: t('s09f.custom') }]}
            value={custom ? 'custom' : String(b.netDays)}
            onChange={(v) => {
              if (v === 'custom') setCustom(true);
              else {
                setCustom(false);
                setBilling({ netDays: Number(v) });
              }
            }}
          />
        </FieldShell>
        {custom ? (
          <NumberField
            label={t('s09f.customDays')}
            suffix={t('units.days')}
            max={365}
            value={b.netDays}
            onChangeValue={(d) => setBilling({ netDays: d ?? 0 })}
            error={errors.netDays || null}
          />
        ) : null}
      </View>

      {!value.isPortal ? (
        <View style={{ gap: 8 }}>
          <TwoCol base={120}>
            <TextField
              label={t('s09f.prefix')}
              value={b.prefix}
              onChangeText={(prefix) => setBilling({ prefix: prefix.replace(/\s/g, '').slice(0, 12) })}
              autoCapitalize="characters"
              autoCorrect={false}
              error={errors.prefix || null}
            />
            <NumberField
              label={t('s09f.nextNumber')}
              max={9_999_999}
              value={b.nextNumber}
              onChangeValue={(n) => setBilling({ nextNumber: n ?? 0 })}
              error={errors.nextNumber || null}
            />
          </TwoCol>
          <Txt variant="caption" color="inkMuted">
            {t('s09f.nextInvoice', { number: invoiceNumber(b.prefix, b.nextNumber, 0) })}
          </Txt>
        </View>
      ) : null}

      <TextField
        label={t('s09f.note')}
        optional
        multiline
        maxLength={300}
        value={b.defaultNote}
        placeholder={t('s09f.notePlaceholder')}
        onChangeText={(defaultNote) => setBilling({ defaultNote })}
      />
      <SwitchRow title={t('s09f.remind')} subtitle={t('s09f.remindHelp')} value={b.remindAtPeriodEnd} onChange={(remindAtPeriodEnd) => setBilling({ remindAtPeriodEnd })} />

      <CycleSheet visible={cycleOpen} value={b.cycle} onClose={() => setCycleOpen(false)} onDone={(cycle) => setBilling({ cycle })} />
    </>
  );
}

function CycleSheet({ visible, value, onClose, onDone }: { visible: boolean; value: BillingCycle; onClose: () => void; onDone: (c: BillingCycle) => void }) {
  const { t } = useTranslation('agencies');
  const [c, setC] = useState<BillingCycle>(value);
  const [opened, setOpened] = useState(visible);
  // Start from the saved value each time the sheet opens.
  if (visible !== opened) {
    setOpened(visible);
    if (visible) setC(value);
  }
  const today = todayLocal();
  const { colors } = useTheme();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('s09f.cycle')}
      dirty={JSON.stringify(c) !== JSON.stringify(value)}
      footer={
        <Button
          label={t('done')}
          block
          onPress={() => {
            onDone(c);
            onClose();
          }}
        />
      }
    >
      <View style={{ gap: 16 }}>
        <ListGroup>
          {CYCLE_KINDS.map((k) => (
            <ListRow
              key={k}
              title={t(`cycle.${k}`)}
              subtitle={t(`cycle.${k}Help`)}
              right={c.kind === k ? <Icon name="check" size={22} color={colors.brand} /> : undefined}
              onPress={() => setC(cycleOfKind(k, c, today))}
              accessibilityLabel={`${t(`cycle.${k}`)}${c.kind === k ? `, ${t('selected')}` : ''}`}
            />
          ))}
        </ListGroup>
        {c.kind === 'weekly' ? (
          <FieldShell label={t('s09f.weekStarts')}>
            <ChoiceChips
              accessibilityLabel={t('s09f.weekStarts')}
              options={WEEKDAY_NAMES.map((d, i) => ({ value: String(i), label: d.slice(0, 3) }))}
              value={String(c.weekStartsOn)}
              onChange={(v) => setC({ kind: 'weekly', weekStartsOn: Number(v) as 0 | 1 | 2 | 3 | 4 | 5 | 6 })}
            />
          </FieldShell>
        ) : null}
        {c.kind === 'biweekly' ? (
          <DateField label={t('s09f.anchor')} help={t('s09f.anchorHelp')} value={c.anchorDate} onChange={(anchorDate) => setC({ kind: 'biweekly', anchorDate })} />
        ) : null}
      </View>
    </Sheet>
  );
}
