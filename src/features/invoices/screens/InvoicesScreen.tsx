/**
 * S-11 Invoices (tab 3, mockup 09): segmented Open · Sent · Paid · All, summary strip (Sent / Submitted only), rows
 * grouped by agency (dot + name, Portal chip), empty state. A row opens S-12, or S-15 for a portal period.
 */
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { db, useLive } from '@/db';
import { formatUsd } from '@/domain/money';
import { t } from '@/i18n';
import { router } from '@/services/router';
import { routes, type InvoicesSegment } from '@/routes';
import { AgencyHeader, CardSlice, EmptyState, InvoiceRow, Screen, Segmented, StatusChip, SummaryStrip, TAB_SNACK_OFFSET, TitleBar, Txt, haptics, useSnackbarOffset, type ChipStatus } from '@/ui';

import { useToday } from '../hooks';
import { invoiceEntries, invoiceList, type InvoiceListEntry as Entry } from '../model';

const SEGMENTS: readonly InvoicesSegment[] = ['open', 'sent', 'paid', 'all'];

export function parseSegment(v: string | string[] | undefined): InvoicesSegment {
  const s = Array.isArray(v) ? v[0] : v;
  return (SEGMENTS as readonly string[]).includes(s ?? '') ? (s as InvoicesSegment) : 'open';
}

export function InvoicesScreen() {
  'use no memo';
  useSnackbarOffset(TAB_SNACK_OFFSET); // B-08: "Job deleted" [Undo] sat on top of the tab bar
  const params = useLocalSearchParams<{ segment?: string }>();
  const [segment, setSegment] = useState<InvoicesSegment>(() => parseSegment(params.segment));
  const today = useToday();
  const m = useLive(() => invoiceList(db, segment, today), [segment, today], ['invoices', 'payments', 'jobs', 'agencies', 'invoice_lines']);

  const segmented = (
    <Segmented<InvoicesSegment>
      accessibilityLabel={t('invoices:s11.segment.a11y')}
      options={SEGMENTS.map((s) => ({ value: s, label: t(`invoices:s11.segment.${s}`) }))}
      value={segment}
      onChange={(s) => {
        haptics.tick();
        setSegment(s);
      }}
    />
  );

  if (!m.hasAny) {
    return (
      <Screen header={<TitleBar title={t('invoices:s11.title')} />} bottomInset={false}>
        {segmented}
        <EmptyState icon="invoices" title={t('invoices:s11.emptyTitle')} body={t('invoices:s11.emptyBody')} />
      </Screen>
    );
  }

  // Virtualised (FlashList v2): only the slices on screen are mounted. Spacing as the old ScrollView body: 24 between
  // sections (segmented, strip, agencies), 8 between an agency header and its card, slices of one agency touch.
  const renderEntry = (e: Entry) => {
    if (e.kind === 'strip') {
      return (
        <View style={{ paddingTop: 24 }}>
          <SummaryStrip
            cells={[
              { label: t('invoices:s11.stripOutstanding'), value: formatUsd(m.outstandingCents) },
              m.overdueCents > 0
                ? { label: t('invoices:s11.stripOverdue'), value: formatUsd(m.overdueCents), icon: 'bang', tone: 'alert' }
                : { label: t('invoices:s11.stripOverdue'), value: formatUsd(0) },
            ]}
          />
        </View>
      );
    }
    if (e.kind === 'segmentEmpty') {
      return (
        <View style={{ paddingTop: 24 }}>
          <Txt variant="callout" color="inkMuted" style={{ textAlign: 'center', paddingVertical: 24 }}>
            {t(`invoices:s11.segmentEmpty.${segment}`)}
          </Txt>
        </View>
      );
    }
    const g = e.group;
    return (
      <View style={e.first ? { paddingTop: 24, gap: 8 } : undefined}>
        {e.first ? <AgencyHeader name={g.agency.name} color={g.agency.color} right={g.agency.isPortal ? <StatusChip status="portal" /> : undefined} /> : null}
        <CardSlice first={e.first} last={e.last}>
          {e.items.map((i, n) => (
            <InvoiceRow
              key={i.id}
              divider={n > 0 || !e.first}
              title={i.title}
              amount={formatUsd(i.amountCents)}
              status={i.status as ChipStatus}
              note={i.note || undefined}
              noteTone={i.noteTone}
              onPress={() => router.push(i.recon ? routes.recon(i.id) : routes.invoice(i.id))}
            />
          ))}
        </CardSlice>
      </View>
    );
  };

  return (
    <Screen header={<TitleBar title={t('invoices:s11.title')} />} bottomInset={false} scroll={false} contentStyle={{ paddingBottom: 0 }}>
      <FlashList
        data={invoiceEntries(m)}
        keyExtractor={(e) => e.key}
        getItemType={(e) => (e.kind === 'slice' ? `${e.first ? 'h' : 'c'}${e.items.length}` : e.kind)}
        ListHeaderComponent={segmented}
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        renderItem={({ item }) => renderEntry(item)}
      />
    </Screen>
  );
}
