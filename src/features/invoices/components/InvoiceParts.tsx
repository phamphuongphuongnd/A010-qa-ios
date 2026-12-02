/**
 * Parts shared by S-12 Invoice detail and S-15 Reconciliation period (mockups 10 / 09): header card, lines card,
 * payments card, "Possible cuts" callout. Take the view model of ../model.ts; no database access.
 */
import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatUsd } from '@/domain/money';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import {
  AgencyName,
  Card,
  InvoiceLine,
  LineGroup,
  ListRow,
  SectionHeader,
  StatusChip,
  Tag,
  TotalRow,
  Txt,
  type ChipStatus,
} from '@/ui';

import { useProgressiveGroups } from '../hooks';
import type { CutView, InvoiceDetailModel, LineView, PaymentView } from '../model';

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.sectionHead}>
        <View style={{ flex: 1 }}>
          <SectionHeader title={title} />
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

export function HeaderCard({
  m,
  title,
  subtitle,
  meta,
  totalLabel,
}: {
  m: InvoiceDetailModel;
  title: string;
  subtitle: string;
  meta: [string, string][];
  totalLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <Card style={{ gap: 10 }}>
      <View style={styles.headTop}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgencyName name={m.agency.name} color={m.agency.color} />
        </View>
        <StatusChip status={m.status as ChipStatus} />
      </View>
      <View>
        <Txt variant="title" weight={700} accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28 }}>
          {title}
        </Txt>
        <Txt variant="callout" color="inkMuted">
          {subtitle}
        </Txt>
      </View>
      {meta.length ? (
        <View style={styles.meta}>
          {meta.map(([k, v]) => (
            <View key={k} style={styles.metaRow}>
              <Txt variant="label" color="inkMuted" weight={400} style={styles.metaKey}>
                {k}
              </Txt>
              <Txt variant="label" weight={400} style={{ flex: 1 }}>
                {v}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}
      <View style={[styles.totalRow, { borderTopColor: colors.line }]}>
        <Txt variant="label" color="inkMuted" weight={400}>
          {totalLabel}
        </Txt>
        <Txt variant="amountXl">{formatUsd(m.totalCents)}</Txt>
      </View>
    </Card>
  );
}

export function LinesCard({ m, onPressLine }: { m: InvoiceDetailModel; onPressLine?: (line: LineView) => void }) {
  const groups = useProgressiveGroups(m.groups);
  return (
    <Section title={t('invoices:s12.lines')}>
      {m.groups.length ? (
        <Card flush>
          {groups.map((g) => (
            <Fragment key={g.group}>
              <LineGroup label={g.label} amount={formatUsd(g.totalCents)} />
              {g.lines.map((l, i) => (
                <InvoiceLine
                  key={l.id}
                  first={i === 0}
                  title={l.title}
                  kind={l.kind}
                  detail={l.detail}
                  amount={formatUsd(l.amountCents)}
                  tags={l.tags}
                  note={l.note ?? undefined}
                  onPress={onPressLine ? () => onPressLine(l) : undefined}
                />
              ))}
            </Fragment>
          ))}
        </Card>
      ) : (
        <Card>
          <Txt variant="callout" color="inkMuted">
            {t('invoices:s12.noLines')}
          </Txt>
        </Card>
      )}
    </Section>
  );
}

export function PaymentsCard({ m, onPressPayment }: { m: InvoiceDetailModel; onPressPayment?: (p: PaymentView) => void }) {
  const { colors } = useTheme();
  const right =
    m.stored === 'closed_short'
      ? `${t('invoices:s12.shortPaid')} ${formatUsd(m.closedShortCents)}`
      : `${t('invoices:s12.outstanding')} ${formatUsd(m.outstandingCents)}`;
  return (
    <Section title={t('invoices:s12.payments')}>
      <Card flush>
        {m.payments.length ? (
          m.payments.map((p, i) => (
            <View key={p.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: colors.line } : null}>
              <ListRow
                title={p.date}
                subtitle={p.reference ? `${p.method} · ${p.reference}` : p.method}
                value={formatUsd(p.amountCents)}
                chevron={false}
                onPress={onPressPayment ? () => onPressPayment(p) : undefined}
                accessibilityLabel={t('invoices:s12.paymentA11y', { date: p.date, method: p.method, amount: formatUsd(p.amountCents) })}
              />
            </View>
          ))
        ) : (
          <View style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
            <Txt variant="callout" color="inkMuted">
              {t('invoices:s12.noPayments')}
            </Txt>
          </View>
        )}
        <TotalRow left={`${t('invoices:s12.paid')} ${formatUsd(m.paidCents)}`} right={right} />
      </Card>
    </Section>
  );
}

export function PossibleCuts({ cuts, shortfallCents, agency }: { cuts: CutView[]; shortfallCents: number; agency: string }) {
  const { colors } = useTheme();
  if (!cuts.length) return null;
  return (
    <View style={[styles.cuts, { backgroundColor: colors.statusWarnBg }]}>
      <View style={{ gap: 10 }}>
        <Txt variant="bodyStrong" style={{ color: colors.statusWarnFg }} accessibilityRole="header">
          {t('invoices:s12.cutsTitle', { amount: formatUsd(shortfallCents) })}
        </Txt>
        {cuts.map((c) => (
          <View key={c.lineId} style={[styles.cut, { backgroundColor: colors.surfaceRaised }]}>
            <View style={styles.cutTop}>
              <Txt variant="callout" weight={600} style={{ flex: 1 }}>
                {c.title}
              </Txt>
              <Txt variant="callout" weight={600}>
                {formatUsd(c.amountCents)}
              </Txt>
            </View>
            <View style={styles.tags}>
              {c.labels.map((label, i) => (
                <Tag key={label} label={label} tone={i === 0 && label === t('invoices:cuts.matches') ? 'warn' : 'neutral'} />
              ))}
            </View>
          </View>
        ))}
        <Txt variant="caption" style={{ color: colors.statusWarnFg }}>
          {t('invoices:s12.cutsHint', { agency })}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  meta: { gap: 2 },
  metaRow: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  metaKey: { minWidth: 88 },
  totalRow: { borderTopWidth: 1, paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' },
  cuts: { borderRadius: 14, padding: 14 },
  cut: { borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 6 },
  cutTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  tags: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
});
