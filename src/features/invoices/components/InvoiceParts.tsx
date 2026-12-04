/**
 * Parts shared by S-12 Invoice detail and S-15 Reconciliation period (mockups 10 / 09): header card, lines card,
 * payments card, "Possible cuts" callout. Take the view model of ../model.ts; no database access.
 */
import { FlashList } from '@shopify/flash-list';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatUsd } from '@/domain/money';
import { formatShortDate } from '@/domain/time';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import {
  AgencyName,
  billingStacked,
  Card,
  CardSlice,
  InvoiceLine,
  LineGroup,
  ListRow,
  Screen,
  SectionHeader,
  StatusChip,
  Tag,
  TotalRow,
  Txt,
  type ChipStatus,
} from '@/ui';

import type { CutView, InvoiceDetailModel, LineGroupView, LineView, PaymentView } from '../model';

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
  // B-06: from 130 % text (or on a very narrow screen) the status chip goes under the agency name instead of eating its width.
  const { width, fontScale } = useWindowDimensions();
  const chipBelow = billingStacked(fontScale) || width < 340;
  return (
    <Card style={{ gap: 10 }}>
      <View style={[styles.headTop, chipBelow && { flexDirection: 'column', alignItems: 'flex-start', gap: 6 }]}>
        <View style={chipBelow ? { alignSelf: 'stretch' } : { flex: 1, minWidth: 0 }}>
          <AgencyName name={m.agency.name} color={m.agency.color} numberOfLines={chipBelow ? 3 : 1} />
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

/** S-15 line state: "Entered in portal · Dec 2" (check) or "Not entered yet" (clock). */
function portalState(on: string | null): { entered: boolean; label: string } {
  return on ? { entered: true, label: t('invoices:s15.lineEntered', { date: formatShortDate(on) }) } : { entered: false, label: t('invoices:s15.lineNotEntered') };
}

/** A group band or a line, in the order of the lines card. */
export type LineItem = { kind: 'band'; group: LineGroupView } | { kind: 'line'; line: LineView; first: boolean };
export interface LineSlice {
  key: string;
  items: LineItem[];
  first: boolean;
  last: boolean;
}

/** A virtualised S-12 / S-15 body row: a slice of the lines card, the title of the notes card, or a slice of it. */
type BodyItem =
  | { kind: 'lines'; key: string; slice: LineSlice }
  | { kind: 'notesTitle'; key: string }
  | { kind: 'notes'; key: string; nodes: ReactNode[]; first: boolean; last: boolean };

/** Paragraphs per slice of the notes card (S-12 Explanation: ~100 for a busy month). */
export const NOTES_PER_SLICE = 8;

/** Bands + lines per slice of the virtualised lines card (one slice ≈ a third of an A13 screen). */
export const LINES_PER_SLICE = 6;

/** The lines card's bands and lines cut in slices of `per` (perf3). */
export function lineSlices(groups: readonly LineGroupView[], per = LINES_PER_SLICE): LineSlice[] {
  const items: LineItem[] = [];
  for (const g of groups) {
    items.push({ kind: 'band', group: g });
    g.lines.forEach((l, i) => items.push({ kind: 'line', line: l, first: i === 0 }));
  }
  const out: LineSlice[] = [];
  for (let i = 0; i < items.length; i += per) {
    const part = items.slice(i, i + per);
    const head = part[0]!;
    out.push({
      key: head.kind === 'band' ? `g:${head.group.group}` : `l:${head.line.id}`,
      items: part,
      first: i === 0,
      last: i + per >= items.length,
    });
  }
  return out;
}

/**
 * S-12 / S-15 body (perf3): `top` (callouts, header card), the "Lines" card, then `bottom` (explanation, payments,
 * buttons…). The lines card is virtualised (FlashList, slices of `LINES_PER_SLICE` stacked into one card): a 110-line
 * month mounted ~1,000 views and took 1.1–1.9 s on a Galaxy A13 — now only the slices on screen. Same spacing as the
 * ScrollView body of `Screen` (24 between sections, 8 under a section title); a short invoice is one slice, i.e.
 * exactly the old `<Card flush>`.
 */
export function LinesScreen({
  header,
  top,
  bottom,
  m,
  onPressLine,
  notes,
}: {
  header: ReactNode;
  top: ReactNode;
  bottom: ReactNode;
  m: InvoiceDetailModel;
  onPressLine?: (line: LineView) => void;
  /**
   * A section card right under the lines whose children (one per paragraph: S-12 Explanation, ~100 for a busy month)
   * are virtualised too, in slices of NOTES_PER_SLICE — same look as `<Section title><Card style={{ gap: 10 }}>`.
   */
  notes?: { title: string; nodes: ReactNode[] } | null;
}) {
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  const slices = lineSlices(m.groups);
  const data: BodyItem[] = slices.map((slice) => ({ kind: 'lines', key: slice.key, slice }));
  if (notes) {
    data.push({ kind: 'notesTitle', key: 'notes' });
    for (let i = 0; i < notes.nodes.length; i += NOTES_PER_SLICE) {
      data.push({ kind: 'notes', key: `n:${i}`, nodes: notes.nodes.slice(i, i + NOTES_PER_SLICE), first: i === 0, last: i + NOTES_PER_SLICE >= notes.nodes.length });
    }
  }
  const title = (
    <View style={{ gap: space[6], paddingBottom: slices.length ? 8 : 0 }}>
      {top}
      <Section title={t('invoices:s12.lines')}>
        {slices.length ? null : (
          <Card>
            <Txt variant="callout" color="inkMuted">
              {t('invoices:s12.noLines')}
            </Txt>
          </Card>
        )}
      </Section>
    </View>
  );
  return (
    <Screen header={header} scroll={false} contentStyle={styles.listBody}>
      <FlashList
        data={data}
        keyExtractor={(s) => s.key}
        getItemType={(s) => (s.kind === 'lines' ? `${s.slice.first ? 'f' : ''}${s.slice.last ? 'l' : ''}` : s.kind)}
        ListHeaderComponent={title}
        ListFooterComponent={<View style={{ gap: space[6], paddingTop: space[6] }}>{bottom}</View>}
        style={styles.list}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: space[6] + insets.bottom }}
        renderItem={({ item: row }) => {
          if (row.kind === 'notesTitle') {
            return (
              <View style={{ paddingTop: space[6], paddingBottom: 8 }}>
                <Section title={notes!.title}>{null}</Section>
              </View>
            );
          }
          if (row.kind === 'notes') {
            return (
              <CardSlice first={row.first} last={row.last}>
                <View style={{ paddingHorizontal: space[4], paddingTop: row.first ? space[4] : 10, paddingBottom: row.last ? space[4] : 0, gap: 10 }}>
                  {row.nodes}
                </View>
              </CardSlice>
            );
          }
          const item = row.slice;
          return (
          <CardSlice first={item.first} last={item.last}>
            {item.items.map((it) =>
              it.kind === 'band' ? (
                <LineGroup key={`g:${it.group.group}`} label={it.group.label} amount={formatUsd(it.group.totalCents)} />
              ) : (
                <InvoiceLine
                  key={it.line.id}
                  first={it.first}
                  title={it.line.title}
                  kind={it.line.kind}
                  detail={it.line.detail}
                  amount={formatUsd(it.line.amountCents)}
                  tags={it.line.tags}
                  note={it.line.note ?? undefined}
                  portal={m.recon && it.line.portalEnteredOn !== undefined ? portalState(it.line.portalEnteredOn) : undefined}
                  onPress={onPressLine ? () => onPressLine(it.line) : undefined}
                />
              ),
            )}
          </CardSlice>
          );
        }}
      />
    </Screen>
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
  listBody: { paddingTop: 0, paddingBottom: 0 },
  list: { marginHorizontal: -16 },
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
