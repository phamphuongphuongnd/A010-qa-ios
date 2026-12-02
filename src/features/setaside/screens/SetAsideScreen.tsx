/**
 * S-17 Set-aside (mockup 14): "% for taxes" / "% for retirement" (0–100, empty = off, saved as typed when valid),
 * range Last 30 days · This month · This year, the result card, the W-2 line and the "not tax advice" footer.
 */
import { useState } from 'react';
import { View } from 'react-native';

import { db, useLive } from '@/db';
import { getSettings, updateSettings } from '@/db/repos/settings';
import { formatPercent, formatUsd } from '@/domain/money';
import type { SetAsideRange } from '@/domain/setaside';
import { useToday } from '@/features/invoices/hooks';
import { t } from '@/i18n';
import { Card, Footnote, ListRow, NavBar, Screen, Segmented, TextField, TotalRow, Txt, haptics } from '@/ui';

import { parsePercent, setAsideModel } from '../model';

const RANGES: readonly SetAsideRange[] = ['last_30_days', 'this_month', 'this_year'];

function PercentField({ label, initial, onValue }: { label: string; initial: number | null; onValue: (v: number | null) => void }) {
  const [text, setText] = useState(initial === null ? '' : String(initial));
  const { error } = parsePercent(text);
  return (
    <TextField
      label={label}
      value={text}
      suffix="%"
      keyboardType="decimal-pad"
      inputMode="decimal"
      maxLength={6}
      error={error ? t('invoices:s17.percentError') : null}
      onChangeText={(s) => {
        setText(s);
        const p = parsePercent(s);
        if (!p.error) onValue(p.value);
      }}
    />
  );
}

export function SetAsideScreen() {
  'use no memo';
  const today = useToday();
  const [range, setRange] = useState<SetAsideRange>('last_30_days');
  const m = useLive(() => setAsideModel(db, range, today), [range, today], ['payments', 'settings', 'invoices']);
  const save = (patch: { taxesPercent?: number | null; retirementPercent?: number | null }) =>
    updateSettings(db, { setAside: { ...getSettings(db).setAside, ...patch } });
  return (
    <Screen header={<NavBar title={t('invoices:s17.title')} />}>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <PercentField label={t('invoices:s17.taxes')} initial={m.taxesPercent} onValue={(v) => save({ taxesPercent: v })} />
          </View>
          <View style={{ flex: 1 }}>
            <PercentField label={t('invoices:s17.retirement')} initial={m.retirementPercent} onValue={(v) => save({ retirementPercent: v })} />
          </View>
        </View>
        <Txt variant="caption" color="inkMuted">
          {t('invoices:s17.help')}
        </Txt>
      </View>
      <Segmented<SetAsideRange>
        accessibilityLabel={t('invoices:s17.range.a11y')}
        options={RANGES.map((r) => ({ value: r, label: t(`invoices:s17.range.${r}`) }))}
        value={range}
        onChange={(r) => {
          haptics.tick();
          setRange(r);
        }}
      />
      <Card flush>
        <ListRow title={t('invoices:s17.received')} value={formatUsd(m.receivedCents)} />
        {m.taxesCents !== null && m.taxesPercent !== null ? (
          <ListRow title={t('invoices:s17.taxesRow', { percent: formatPercent(m.taxesPercent) })} value={formatUsd(m.taxesCents)} />
        ) : null}
        {m.retirementCents !== null && m.retirementPercent !== null ? (
          <ListRow title={t('invoices:s17.retirementRow', { percent: formatPercent(m.retirementPercent) })} value={formatUsd(m.retirementCents)} />
        ) : null}
        <TotalRow left={t('invoices:s17.total')} right={formatUsd(m.totalCents)} big />
      </Card>
      <Txt variant="callout" color="inkMuted">
        {t('invoices:s17.w2')}
      </Txt>
      <Footnote>{t('invoices:s17.footer')}</Footnote>
    </Screen>
  );
}
