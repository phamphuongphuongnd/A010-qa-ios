/**
 * S-16 Reports (tab 4, mockup 13): period (This month · Last month · This year · Custom) and By job date / By payment
 * date; stat cards (Billed 1099, Received, Outstanding + not sent yet, Short-paid, W-2 est.), 12-month chart, by
 * agency (tap → S-07 filtered), Miles, Expenses, Cancellations, Export CSV (S-16a), "not tax advice" footer.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { db, useLive } from '@/db';
import { formatUsd } from '@/domain/money';
import { formatHours } from '@/domain/time';
import { useToday } from '@/features/invoices/hooks';
import { monthLong, periodLong } from '@/features/invoices/format';
import { Section } from '@/features/invoices/components/InvoiceParts';
import { t } from '@/i18n';
import { router } from '@/services/router';
import { routes } from '@/routes';
import { AgencyName, Button, Card, DateField, EmptyState, Footnote, ListGroup, ListRow, Screen, Segmented, StatCard, TAB_SNACK_OFFSET, TitleBar, Txt, haptics, useSnackbarOffset } from '@/ui';

import { MonthChart } from '../components/MonthChart';
import { buildReport, reportPeriod, type Period, type ReportMode, type ReportRange } from '../model';

const RANGES: readonly ReportRange[] = ['this_month', 'last_month', 'this_year', 'custom'];

/** "November 2026", "2026", "Nov 3–20, 2026". */
export function periodTitle(p: Period): string {
  const [ys, ms] = [p.start.slice(0, 4), p.start.slice(5, 7)];
  if (p.start === `${ys}-01-01` && p.end === `${ys}-12-31`) return ys;
  if (p.start.endsWith('-01') && p.end.slice(0, 7) === `${ys}-${ms}` && Number(p.end.slice(8)) >= 28) {
    const next = new Date(Date.UTC(Number(ys), Number(ms), 1));
    next.setUTCDate(0);
    if (next.getUTCDate() === Number(p.end.slice(8))) return monthLong(p.start.slice(0, 7));
  }
  return periodLong(p.start, p.end);
}

export function ReportsScreen() {
  'use no memo';
  useSnackbarOffset(TAB_SNACK_OFFSET);
  const today = useToday();
  const [range, setRange] = useState<ReportRange>('this_month');
  const [mode, setMode] = useState<ReportMode>('job');
  const [custom, setCustom] = useState<Period>({ start: `${today.slice(0, 4)}-01-01`, end: today });
  const period = reportPeriod(range, today, custom);
  const r = useLive(() => buildReport(db, period, mode), [period.start, period.end, mode], ['jobs', 'invoices', 'invoice_lines', 'payments', 'expenses', 'agencies', 'w2_sources']);
  const defaultMonth = Number(period.end.slice(5, 7)) - 1;
  const [picked, setPicked] = useState<{ key: string; index: number } | null>(null);
  const chartKey = `${r.year}`;
  const selected = picked?.key === chartKey ? picked.index : defaultMonth;

  if (!r.hasAny) {
    return (
      <Screen header={<TitleBar title={t('invoices:s16.title')} />} bottomInset={false}>
        <EmptyState icon="reports" title={t('invoices:s16.emptyTitle')} body={t('invoices:s16.emptyBody')} />
      </Screen>
    );
  }

  const kinds = (list: { label: string }[]) => list.map((x) => x.label).join(', ');
  const sum = (list: { cents: number }[]) => list.reduce((s, x) => s + x.cents, 0);
  const miles = (tenths: number) => t('invoices:s16.mi', { miles: Number((tenths / 10).toFixed(1)) });

  return (
    <Screen header={<TitleBar title={t('invoices:s16.title')} />} bottomInset={false}>
      <View style={{ gap: 12 }}>
        <Segmented<ReportRange>
          accessibilityLabel={t('invoices:s16.range.a11y')}
          options={RANGES.map((v) => ({ value: v, label: t(`invoices:s16.range.${v}`) }))}
          value={range}
          onChange={(v) => {
            haptics.tick();
            setRange(v);
          }}
        />
        {range === 'custom' ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <DateField label={t('invoices:s16.from')} value={custom.start} maximumDate={custom.end} onChange={(d) => setCustom((c) => ({ ...c, start: d }))} />
            </View>
            <View style={{ flex: 1 }}>
              <DateField label={t('invoices:s16.to')} value={custom.end} minimumDate={custom.start} onChange={(d) => setCustom((c) => ({ ...c, end: d }))} />
            </View>
          </View>
        ) : null}
        <Segmented<ReportMode>
          accessibilityLabel={t('invoices:s16.mode.a11y')}
          options={[
            { value: 'job', label: t('invoices:s16.mode.job') },
            { value: 'payment', label: t('invoices:s16.mode.payment') },
          ]}
          value={mode}
          onChange={(v) => {
            haptics.tick();
            setMode(v);
          }}
        />
      </View>

      <View style={styles.stats}>
        <StatCard style={styles.full} label={t('invoices:s16.billed', { period: periodTitle(period) })} value={formatUsd(r.billedCents)} />
        <StatCard style={styles.half} label={t('invoices:s16.received')} value={formatUsd(r.receivedCents)} />
        <StatCard
          style={styles.half}
          label={t('invoices:s16.outstanding')}
          value={formatUsd(r.outstandingCents)}
          note={r.notSentCents > 0 ? t('invoices:s16.notSent', { amount: formatUsd(r.notSentCents) }) : undefined}
        />
        <StatCard style={styles.half} label={t('invoices:s16.shortPaid')} value={formatUsd(r.shortPaidCents)} />
        <StatCard
          style={styles.half}
          label={t('invoices:s16.w2')}
          value={formatUsd(r.w2Cents)}
          note={r.w2Jobs ? t('invoices:s16.w2Note', { count: r.w2Jobs, hours: formatHours(r.w2Minutes).replace('.0 h', ' h') }) : undefined}
        />
      </View>

      <MonthChart year={r.year} months={r.months} selected={selected} mode={mode} onSelect={(index) => setPicked({ key: chartKey, index })} />

      <Section title={t('invoices:s16.byAgency')}>
        {r.agencies.length ? (
          <ListGroup>
            {r.agencies.map((a) => (
              <Card key={a.id} flush onPress={() => router.push(routes.jobs({ agencyId: a.id, segment: 'past' }))} accessibilityLabel={a.name}>
                <View style={{ padding: 16, gap: 8 }}>
                  <AgencyName name={a.name} color={a.color} />
                  <View style={styles.grid}>
                    <Cell label={t('invoices:s16.jobs')} value={String(a.jobs)} />
                    <Cell label={t('invoices:s16.hours')} value={(a.minutes / 60).toFixed(1)} />
                    <Cell label={t('invoices:s16.billedCol')} value={formatUsd(a.billedCents)} />
                    <Cell label={t('invoices:s16.receivedCol')} value={formatUsd(a.receivedCents)} />
                    {a.shortPaidCents > 0 ? <Cell label={t('invoices:s16.shortCol')} value={formatUsd(a.shortPaidCents)} /> : null}
                  </View>
                </View>
              </Card>
            ))}
          </ListGroup>
        ) : (
          <Txt variant="callout" color="inkMuted">
            {t('invoices:s16.nothing')}
          </Txt>
        )}
      </Section>

      <Section title={t('invoices:s16.miles')}>
        <ListGroup>
          <ListRow
            title={t('invoices:s16.totalDriven')}
            subtitle={r.miles.byAgency.map((x) => `${x.name} ${Number((x.tenths / 10).toFixed(1))}`).join(' · ') || undefined}
            value={miles(r.miles.totalTenths)}
          />
          <ListRow title={t('invoices:s16.paidMiles')} value={miles(r.miles.paidTenths)} />
          <ListRow title={t('invoices:s16.mileageBilled')} value={formatUsd(r.miles.mileageCents)} />
        </ListGroup>
      </Section>

      <Section title={t('invoices:s16.expenses')}>
        <ListGroup>
          <ListRow title={t('invoices:s16.reimbursed')} subtitle={kinds(r.expenses.reimbursed) || t('invoices:s16.none')} value={formatUsd(sum(r.expenses.reimbursed))} />
          <ListRow
            title={t('invoices:s16.notReimbursed')}
            subtitle={r.expenses.notReimbursed.length ? t('invoices:s16.keep', { kinds: kinds(r.expenses.notReimbursed) }) : t('invoices:s16.none')}
            value={formatUsd(sum(r.expenses.notReimbursed))}
          />
        </ListGroup>
      </Section>

      <Section title={t('invoices:s16.cancellations')}>
        <ListGroup>
          <ListRow
            title={t('invoices:s16.cancelled')}
            subtitle={t('invoices:s16.cancelledNote', { billable: r.cancellations.billable, not: r.cancellations.notBillable })}
            value={String(r.cancellations.cancelled)}
          />
          <ListRow title={t('invoices:s16.noShows')} value={String(r.cancellations.noShows)} />
        </ListGroup>
      </Section>

      <Button variant="secondary" icon="download" label={t('invoices:s16.export')} block onPress={() => router.push(routes.reportsExport())} />
      <Footnote />
    </Screen>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.cell}>
      <Txt variant="caption" color="inkMuted">
        {label}
      </Txt>
      <Txt variant="callout" weight={600}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  full: { flexBasis: '100%' },
  half: { flexGrow: 1, flexBasis: 150 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  cell: { minWidth: 64 },
});
