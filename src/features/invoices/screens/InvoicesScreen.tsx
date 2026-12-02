/**
 * S-11 Invoices (tab 3, mockup 09): segmented Open · Sent · Paid · All, summary strip (Sent / Submitted only), rows
 * grouped by agency (dot + name, Portal chip), empty state. A row opens S-12, or S-15 for a portal period.
 */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { db, useLive } from '@/db';
import { formatUsd } from '@/domain/money';
import { t } from '@/i18n';
import { router } from '@/services/router';
import { routes, type InvoicesSegment } from '@/routes';
import { AgencyHeader, EmptyState, InvoiceRow, ListGroup, Screen, Segmented, StatusChip, SummaryStrip, TitleBar, Txt, haptics, type ChipStatus } from '@/ui';

import { useToday } from '../hooks';
import { invoiceList } from '../model';

const SEGMENTS: readonly InvoicesSegment[] = ['open', 'sent', 'paid', 'all'];

export function parseSegment(v: string | string[] | undefined): InvoicesSegment {
  const s = Array.isArray(v) ? v[0] : v;
  return (SEGMENTS as readonly string[]).includes(s ?? '') ? (s as InvoicesSegment) : 'open';
}

export function InvoicesScreen() {
  'use no memo';
  const params = useLocalSearchParams<{ segment?: string }>();
  const [segment, setSegment] = useState<InvoicesSegment>(() => parseSegment(params.segment));
  const today = useToday();
  const m = useLive(() => invoiceList(db, segment, today), [segment, today], ['invoices', 'payments', 'jobs', 'agencies', 'invoice_lines']);

  return (
    <Screen header={<TitleBar title={t('invoices:s11.title')} />} bottomInset={false}>
      <Segmented<InvoicesSegment>
        accessibilityLabel={t('invoices:s11.segment.a11y')}
        options={SEGMENTS.map((s) => ({ value: s, label: t(`invoices:s11.segment.${s}`) }))}
        value={segment}
        onChange={(s) => {
          haptics.tick();
          setSegment(s);
        }}
      />
      {!m.hasAny ? (
        <EmptyState icon="invoices" title={t('invoices:s11.emptyTitle')} body={t('invoices:s11.emptyBody')} />
      ) : (
        <>
          {m.outstandingCents > 0 ? (
            <SummaryStrip
              cells={[
                { label: t('invoices:s11.stripOutstanding'), value: formatUsd(m.outstandingCents) },
                m.overdueCents > 0
                  ? { label: t('invoices:s11.stripOverdue'), value: formatUsd(m.overdueCents), icon: 'bang', tone: 'alert' }
                  : { label: t('invoices:s11.stripOverdue'), value: formatUsd(0) },
              ]}
            />
          ) : null}
          {m.groups.length === 0 ? (
            <Txt variant="callout" color="inkMuted" style={{ textAlign: 'center', paddingVertical: 24 }}>
              {t(`invoices:s11.segmentEmpty.${segment}`)}
            </Txt>
          ) : (
            m.groups.map((g) => (
              <View key={g.agency.id} style={{ gap: 8 }}>
                <AgencyHeader name={g.agency.name} color={g.agency.color} right={g.agency.isPortal ? <StatusChip status="portal" /> : undefined} />
                <ListGroup>
                  {g.items.map((i) => (
                    <InvoiceRow
                      key={i.id}
                      title={i.title}
                      amount={formatUsd(i.amountCents)}
                      status={i.status as ChipStatus}
                      note={i.note || undefined}
                      noteTone={i.noteTone}
                      onPress={() => router.push(i.recon ? routes.recon(i.id) : routes.invoice(i.id))}
                    />
                  ))}
                </ListGroup>
              </View>
            ))
          )}
        </>
      )}
    </Screen>
  );
}
