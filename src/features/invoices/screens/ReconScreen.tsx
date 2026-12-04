/**
 * S-15 Reconciliation period (Portal agency, mockup 09): what Terpbook expects to be paid for a period, no PDF.
 * Open / Ready to submit: Copy summary (clipboard, then the Mark as submitted sheet) · Mark as submitted (date +
 * optional portal reference) · Add a job. Submitted and later: Record payment · Copy summary · Reopen · Close as
 * short-paid when a payment left a gap. An invoice id lands on S-12.
 */
import * as Clipboard from 'expo-clipboard';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { font, useTheme } from '@/theme';

import { db, useLive } from '@/db';
import { formatHours, formatDayDate } from '@/domain/time';
import { formatUsd } from '@/domain/money';
import { t } from '@/i18n';
import { router } from '@/services/router';
import { parseId, routes } from '@/routes';
import { clearJobsPortalEntered, closeAsShortPaid, deletePayment, markJobsPortalEntered, markReconSubmitted, reopenInvoice } from '@/services';
import { deadlineText } from '../deadline';
import { Button, ButtonRow, Callout, Card, ConfirmDialog, DateField, EmptyState, Icon, NavBar, Screen, Sheet, TextField, Txt, haptics, showSnackbar } from '@/ui';

import { HeaderCard, LinesScreen, PaymentsCard, PossibleCuts } from '../components/InvoiceParts';
import { useToday } from '../hooks';
import { invoiceDetail, portalSummary, type InvoiceDetailModel, type PaymentView, type PortalProgress } from '../model';
import { runWrite } from '../run';
import { dueText } from './InvoiceDetailScreen';

type Dialog = 'reopen' | 'close' | { payment: PaymentView } | null;

export function reconMeta(m: InvoiceDetailModel, today: string): [string, string][] {
  if (m.submittedOn) {
    const date = formatDayDate(m.submittedOn);
    return [
      [t('invoices:s15.submitted'), m.portalRef ? t('invoices:s15.submittedRef', { date, ref: m.portalRef }) : date],
      [t('invoices:s12.due'), dueText(m, today)],
    ];
  }
  return [
    [t('invoices:s15.submitted'), t('invoices:s15.notSubmitted')],
    [t('invoices:s15.periodEnds'), formatDayDate(m.periodEnd)],
    [t('invoices:s12.terms'), m.termsText],
  ];
}

export function summaryStats(m: InvoiceDetailModel) {
  return { jobs: t('invoices:common.jobs', { count: m.jobsCount }), hours: formatHours(m.serviceMinutes), amount: formatUsd(m.totalCents) };
}

export function ReconScreen() {
  'use no memo';
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = parseId(raw);
  const today = useToday();
  const m = useLive(() => (id ? invoiceDetail(db, id, today) : null), [id, today], ['invoices', 'invoice_lines', 'payments', 'jobs', 'agencies', 'rate_profiles']);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);

  if (!m || id === null) {
    return (
      <Screen header={<NavBar title={t('invoices:s15.title')} />}>
        <EmptyState icon="portal" title={t('invoices:common.notFound')} actionLabel={t('invoices:common.goBack')} onAction={() => router.back()} />
      </Screen>
    );
  }
  if (!m.recon) return <Redirect href={routes.invoice(id)} />;

  const open = m.stored === 'draft';
  const markAllEntered = () => {
    const pending = m.portal?.pendingJobIds ?? [];
    runWrite(
      (d) => markJobsPortalEntered(d, pending, today),
      (changed) => {
        haptics.success();
        showSnackbar({
          message: t('invoices:s15.markedAll', { count: changed.length }),
          actions: [{ label: t('ui:snackbar.undo'), onPress: () => void runWrite((d) => clearJobsPortalEntered(d, changed)) }],
        });
      },
    );
  };
  const copy = async (thenSubmit: boolean) => {
    try {
      await Clipboard.setStringAsync(portalSummary(m));
      haptics.tick();
      if (thenSubmit) {
        setCopied(true);
        setSubmitOpen(true);
      } else {
        showSnackbar({ message: t('invoices:s15.copied', summaryStats(m)) });
      }
    } catch {
      showSnackbar({ message: t('invoices:common.saveFailed') });
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('invoices:s15.title') }} />
      <LinesScreen
        header={<NavBar title={t('invoices:s15.title')} />}
        m={m}
        onPressLine={(l) => (l.jobId ? router.push(routes.job(l.jobId)) : undefined)}
        top={
          <>
            <Callout tone="brand" icon="portal">
              {t('invoices:s15.explain', { agency: m.agency.name })}
            </Callout>
            {m.deadline ? (
              <Callout tone={m.deadline.warn ? 'warn' : 'neutral'} icon="clock">
                {deadlineText(m.deadline)}
              </Callout>
            ) : null}
            {m.status === 'overdue' && m.dueOn ? (
              <Callout tone="alert">
                {t('invoices:s12.overdueBanner', { count: m.overdueDays, amount: formatUsd(m.outstandingCents), date: formatDayDate(m.dueOn) })}
              </Callout>
            ) : null}
            <HeaderCard
              m={m}
              title={m.periodLabel}
              subtitle={t('invoices:s15.kindLine', { jobs: t('invoices:common.jobs', { count: m.jobsCount }) })}
              meta={reconMeta(m, today)}
              totalLabel={t('invoices:s15.expected')}
            />
            {m.portal && m.portal.total > 0 ? <PortalProgressCard progress={m.portal} onMarkAll={markAllEntered} /> : null}
          </>
        }
        bottom={
          <>
            {m.sent || m.payments.length > 0 ? (
              <PaymentsCard m={m} onPressPayment={m.stored !== 'draft' ? (p) => setDialog({ payment: p }) : undefined} />
            ) : null}
            <PossibleCuts cuts={m.cuts} shortfallCents={m.shortfallCents} agency={m.agencyShort} />

            <View style={{ gap: 12 }}>
              {open ? (
                <>
                  <Button label={t('invoices:s15.copy')} icon="copy" block onPress={() => copy(true)} disabled={m.lines.length === 0} />
                  <ButtonRow>
                    <Button variant="secondary" label={t('invoices:s15.markSubmitted')} onPress={() => setSubmitOpen(true)} disabled={m.lines.length === 0} />
                    <Button variant="secondary" label={t('invoices:s12.addJob')} onPress={() => router.push(routes.jobNew({ agencyId: m.agency.id, done: true }))} />
                  </ButtonRow>
                </>
              ) : (
                <>
                  {m.canRecordPayment ? <Button label={t('invoices:s12.recordPayment')} block onPress={() => router.push(routes.payment(id))} /> : null}
                  <ButtonRow>
                    <Button variant="secondary" label={t('invoices:s15.copy')} icon="copy" onPress={() => copy(false)} />
                    {m.canReopen ? <Button variant="secondary" label={t('invoices:s12.reopenConfirm')} onPress={() => setDialog('reopen')} /> : null}
                  </ButtonRow>
                  {m.canCloseShort ? <Button variant="dangerGhost" label={t('invoices:s12.closeShort')} block onPress={() => setDialog('close')} /> : null}
                  {m.stored === 'submitted' ? (
                    <Button variant="ghost" label={t('invoices:s15.editSubmitted')} block onPress={() => setSubmitOpen(true)} />
                  ) : null}
                </>
              )}
            </View>
          </>
        }
      />

      {submitOpen ? (
        <SubmitSheet
          m={m}
          today={today}
          copied={copied}
          notEntered={open ? (m.portal?.pendingJobIds.length ?? 0) : 0}
          onClose={() => {
            setSubmitOpen(false);
            setCopied(false);
          }}
          onSubmit={(submittedOn, portalRef) =>
            runWrite(
              (d) => markReconSubmitted(d, id, { submittedOn, portalRef }),
              () => {
                haptics.success();
                setSubmitOpen(false);
                setCopied(false);
                showSnackbar({ message: t('invoices:s15.submittedSnack') });
              },
            )
          }
        />
      ) : null}

      <ConfirmDialog
        visible={dialog === 'reopen'}
        title={t('invoices:s15.reopenTitle')}
        body={t('invoices:s15.reopenBody', { agency: m.agency.name })}
        cancelLabel={t('common:actions.cancel')}
        confirmLabel={t('invoices:s12.reopenConfirm')}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          runWrite((d) => reopenInvoice(d, id));
        }}
      />
      <ConfirmDialog
        visible={dialog === 'close'}
        title={t('invoices:s15.closeTitle', { period: m.periodShort, amount: formatUsd(m.outstandingCents) })}
        body={t('invoices:s12.closeBody')}
        cancelLabel={t('common:actions.cancel')}
        confirmLabel={t('invoices:s12.closeConfirm')}
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          runWrite((d) => closeAsShortPaid(d, id));
        }}
      />
      <ConfirmDialog
        visible={!!dialog && typeof dialog === 'object'}
        title={t('invoices:s12.deletePaymentTitle')}
        body={
          dialog && typeof dialog === 'object'
            ? t('invoices:s12.deletePaymentBody', { amount: formatUsd(dialog.payment.amountCents), date: dialog.payment.date })
            : ''
        }
        cancelLabel={t('common:actions.cancel')}
        confirmLabel={t('common:actions.delete')}
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          const p = dialog && typeof dialog === 'object' ? dialog.payment : null;
          setDialog(null);
          if (p) runWrite((d) => deletePayment(d, p.id), () => showSnackbar({ message: t('invoices:s12.paymentDeleted') }));
        }}
      />
    </>
  );
}

/** "2 of 3 jobs entered in the portal" (check / clock icon + text) and "Mark all as entered". */
function PortalProgressCard({ progress, onMarkAll }: { progress: PortalProgress; onMarkAll: () => void }) {
  const { colors } = useTheme();
  const done = progress.entered === progress.total;
  return (
    <Card>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name={done ? 'check' : 'clock'} size={20} color={done ? colors.statusPaidFg : colors.inkMuted} />
          <Txt style={[font(600, 15, 22), { flex: 1 }]}>{t('invoices:s15.progress', { entered: progress.entered, total: progress.total })}</Txt>
        </View>
        {done ? null : <Button variant="secondary" size="sm" label={t('invoices:s15.markAll')} onPress={onMarkAll} style={{ alignSelf: 'flex-start' }} />}
      </View>
    </Card>
  );
}

function SubmitSheet({
  m,
  today,
  copied,
  notEntered,
  onClose,
  onSubmit,
}: {
  m: InvoiceDetailModel;
  today: string;
  copied: boolean;
  /** Jobs of the period not marked as entered in the portal yet (a gentle warning, never blocks). */
  notEntered: number;
  onClose: () => void;
  onSubmit: (submittedOn: string, portalRef: string | null) => void;
}) {
  const [date, setDate] = useState(m.submittedOn ?? today);
  const [ref, setRef] = useState(m.portalRef ?? '');
  const dirty = date !== (m.submittedOn ?? today) || ref.trim() !== (m.portalRef ?? '');
  return (
    <Sheet
      visible
      onClose={onClose}
      dirty={dirty}
      title={t('invoices:s15.markSubmitted')}
      subtitle={t('invoices:s15.sheetSubtitle', { agency: m.agency.name, period: m.periodShort })}
      footer={<Button label={t('invoices:s15.markSubmitted')} block onPress={() => onSubmit(date, ref.trim() || null)} />}
    >
      <View style={{ gap: 16 }}>
        <DateField label={t('invoices:s15.submittedOn')} value={date} onChange={setDate} />
        <TextField label={t('invoices:s15.portalRef')} optional value={ref} onChangeText={setRef} maxLength={80} autoCapitalize="characters" />
        {notEntered > 0 ? <Callout tone="warn">{t('invoices:s15.notEnteredWarn', { count: notEntered })}</Callout> : null}
        {copied ? (
          <Callout tone="brand" icon="check">
            {t('invoices:s15.copied', summaryStats(m))}
          </Callout>
        ) : null}
      </View>
    </Sheet>
  );
}
