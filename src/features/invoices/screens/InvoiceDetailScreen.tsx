/**
 * S-12 Invoice detail (mockup 10): header card, lines (tap → Line note sheet + Open job), Explanation of charges
 * (Include on PDF, Edit text), payments + Possible cuts, buttons by status:
 * - Draft / Ready to send: Review & send (business info check → "Finalize now?" while the period runs → S-13),
 *   Add a job (S-03 with the agency), Invoice note; a finalized one also Reopen to edit.
 * - Sent / Partially paid / Overdue: Record payment (S-14), Share PDF again (S-13), Reopen to edit (→ -R1),
 *   Close as short-paid when a payment left a gap. Paid: Share again, Reopen. Closed short: Share again.
 * A portal period id lands on S-15.
 */
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { db, useLive } from '@/db';
import { getSettings } from '@/db/repos/settings';
import { setLineNote } from '@/db/repos/invoices';
import { daysBetween, formatDayDate } from '@/domain/time';
import { formatUsd } from '@/domain/money';
import { invoiceFiles } from '@/files';
import { t } from '@/i18n';
import { router } from '@/services/router';
import { parseId, routes } from '@/routes';
import { closeAsShortPaid, deletePayment, finalizeInvoice, reopenInvoice, updateInvoiceText } from '@/services';
import { Button, ButtonRow, Callout, Card, ConfirmDialog, EmptyState, NavBar, Screen, Switch, TextButton, Txt, haptics, showSnackbar } from '@/ui';

import { HeaderCard, LinesScreen, PaymentsCard, PossibleCuts, Section } from '../components/InvoiceParts';
import { TextSheet } from '../components/TextSheet';
import { deadlineText } from '../deadline';
import { businessReady } from '../document';
import { useToday } from '../hooks';
import { invoiceDetail, type InvoiceDetailModel, type LineView, type PaymentView } from '../model';
import { runWrite } from '../run';

type Dialog = 'finalize' | 'reopen' | 'close' | 'business' | { payment: PaymentView } | null;

export function dueText(m: InvoiceDetailModel, today: string): string {
  if (!m.dueOn) return '';
  const date = formatDayDate(m.dueOn);
  const days = daysBetween(today, m.dueOn);
  if ((m.status === 'sent' || m.status === 'partially_paid' || m.status === 'submitted') && days >= 0) {
    return days === 0 ? t('invoices:s12.dueToday', { date }) : t('invoices:s12.dueIn', { date, count: days });
  }
  return t('invoices:s12.dueNet', { date, terms: m.termsText });
}

export function headerMeta(m: InvoiceDetailModel, today: string): [string, string][] {
  if (!m.sent) {
    return [
      [t('invoices:s12.issueDate'), t('invoices:s12.issueDateDraft')],
      [t('invoices:s12.terms'), m.termsText],
      [t('invoices:s12.number'), m.number ?? t('invoices:s12.numberDraft', { number: m.nextNumber ?? '' })],
    ];
  }
  return [
    [t('invoices:s12.issued'), m.issuedOn ? formatDayDate(m.issuedOn) : ''],
    [t('invoices:s12.due'), dueText(m, today)],
  ];
}

export function InvoiceDetailScreen() {
  'use no memo';
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = parseId(raw);
  const today = useToday();
  const m = useLive(() => (id ? invoiceDetail(db, id, today) : null), [id, today], ['invoices', 'invoice_lines', 'payments', 'jobs', 'agencies', 'rate_profiles']);
  const [line, setLine] = useState<LineView | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [explOpen, setExplOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);

  if (!m || id === null) {
    return (
      <Screen header={<NavBar title={t('invoices:s12.title')} />}>
        <EmptyState icon="invoices" title={t('invoices:common.notFound')} actionLabel={t('invoices:common.goBack')} onAction={() => router.back()} />
      </Screen>
    );
  }
  if (m.recon) return <Redirect href={routes.recon(id)} />;

  const notesEditable = m.stored === 'draft' || m.stored === 'finalized';
  const finalize = () =>
    runWrite(
      (d) => finalizeInvoice(d, id),
      () => router.push(routes.invoicePdf(id)),
    );
  const reviewSend = () => {
    if (!businessReady(getSettings(db).business)) return setDialog('business');
    if (m.stored === 'finalized') return router.push(routes.invoicePdf(id));
    if (m.lines.length === 0) return showSnackbar({ message: t('invoices:s12.emptyFinalize') });
    if (m.periodOpen) return setDialog('finalize');
    finalize();
  };

  const explanationShown = notesEditable || (m.explanation.include && m.explanation.lines.length > 0);

  return (
    <>
      <Stack.Screen options={{ title: t('invoices:s12.title') }} />
      <LinesScreen
        header={<NavBar title={t('invoices:s12.title')} />}
        m={m}
        onPressLine={setLine}
        notes={
          explanationShown
            ? {
                title: t('invoices:s12.explanation'),
                // One node per paragraph (virtualised, perf3): the switch, the explanation lines, the edit button.
                nodes: [
                  notesEditable ? (
                    <View key="include" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                      <Txt variant="callout" weight={500} style={{ flex: 1 }}>
                        {t('invoices:s12.includeOnPdf')}
                      </Txt>
                      <Switch
                        value={m.explanation.include}
                        accessibilityLabel={t('invoices:s12.includeOnPdf')}
                        onChange={(v) => runWrite((d) => updateInvoiceText(d, id, { includeExplanation: v }))}
                      />
                    </View>
                  ) : null,
                  ...(m.explanation.lines.length
                    ? m.explanation.lines.map((s, i) => (
                        <Txt key={`l${i}`} variant="callout">
                          {s}
                        </Txt>
                      ))
                    : [
                        <Txt key="empty" variant="callout" color="inkMuted">
                          {t('invoices:s12.explanationEmpty')}
                        </Txt>,
                      ]),
                  notesEditable ? (
                    <View key="edit" style={{ alignItems: 'flex-start' }}>
                      <TextButton label={t('invoices:s12.editText')} onPress={() => setExplOpen(true)} />
                    </View>
                  ) : null,
                ].filter((n) => n !== null),
              }
            : null
        }
        top={
          <>
            {m.status === 'overdue' && m.dueOn ? (
              <Callout tone="alert">
                {t('invoices:s12.overdueBanner', { count: m.overdueDays, amount: formatUsd(m.outstandingCents), date: formatDayDate(m.dueOn) })}
              </Callout>
            ) : null}
            {m.deadline ? (
              <Callout tone={m.deadline.warn ? 'warn' : 'neutral'} icon="clock">
                {deadlineText(m.deadline)}
              </Callout>
            ) : null}
            <HeaderCard
              m={m}
              title={m.label}
              subtitle={`${m.periodLabel} · ${t('invoices:common.jobs', { count: m.jobsCount })}`}
              meta={headerMeta(m, today)}
              totalLabel={t('invoices:s12.total')}
            />
          </>
        }
        bottom={
          <>
            {m.sent || m.payments.length > 0 ? (
              <PaymentsCard m={m} onPressPayment={m.stored === 'sent' || m.stored === 'closed_short' ? (p) => setDialog({ payment: p }) : undefined} />
            ) : null}
            <PossibleCuts cuts={m.cuts} shortfallCents={m.shortfallCents} agency={m.agencyShort} />

            {m.note && !notesEditable ? (
              <Section title={t('invoices:s12.note')}>
                <Card>
                  <Txt variant="callout">{m.note}</Txt>
                </Card>
              </Section>
            ) : null}

            <View style={{ gap: 12 }}>
              {notesEditable ? (
                <>
                  <Button label={t('invoices:s12.reviewSend')} icon="send" block onPress={reviewSend} />
                  <ButtonRow>
                    {m.stored === 'draft' ? (
                      <Button variant="secondary" label={t('invoices:s12.addJob')} onPress={() => router.push(routes.jobNew({ agencyId: m.agency.id, done: true }))} />
                    ) : (
                      <Button variant="secondary" label={t('invoices:s12.reopen')} onPress={() => setDialog('reopen')} />
                    )}
                    <Button variant="secondary" label={t('invoices:s12.invoiceNote')} onPress={() => setNoteOpen(true)} />
                  </ButtonRow>
                </>
              ) : (
                <>
                  {m.canRecordPayment ? <Button label={t('invoices:s12.recordPayment')} block onPress={() => router.push(routes.payment(id))} /> : null}
                  <ButtonRow>
                    <Button variant="secondary" label={t('invoices:s12.sharePdfAgain')} icon="share" onPress={() => router.push(routes.invoicePdf(id))} />
                    {m.canReopen ? <Button variant="secondary" label={t('invoices:s12.reopen')} onPress={() => setDialog('reopen')} /> : null}
                  </ButtonRow>
                  {m.canCloseShort ? <Button variant="dangerGhost" label={t('invoices:s12.closeShort')} block onPress={() => setDialog('close')} /> : null}
                </>
              )}
            </View>
          </>
        }
      />

      <TextSheet
        visible={!!line}
        title={t('invoices:lineNote.title')}
        subtitle={line ? `${line.title} · ${line.kind} · ${formatUsd(line.amountCents)}` : undefined}
        label={t('invoices:lineNote.label')}
        help={notesEditable ? t('invoices:lineNote.help') : t('invoices:lineNote.locked')}
        initial={line?.note ?? ''}
        maxLength={200}
        readOnly={!notesEditable}
        onClose={() => setLine(null)}
        onSave={(text) => {
          const l = line;
          if (!l) return;
          try {
            setLineNote(db, l.id, text || null);
            setLine(null);
          } catch {
            showSnackbar({ message: t('invoices:common.saveFailed') });
          }
        }}
        extra={
          line?.jobId ? (
            <Button
              variant="secondary"
              label={t('invoices:lineNote.openJob')}
              block
              onPress={() => {
                const jobId = line.jobId!;
                setLine(null);
                router.push(routes.job(jobId));
              }}
            />
          ) : null
        }
      />
      <TextSheet
        visible={noteOpen}
        title={t('invoices:invoiceNote.title')}
        subtitle={`${m.agency.name} · ${m.periodShort}`}
        label={t('invoices:invoiceNote.label')}
        help={t('invoices:invoiceNote.help')}
        initial={m.note ?? ''}
        maxLength={500}
        onClose={() => setNoteOpen(false)}
        onSave={(text) => runWrite((d) => updateInvoiceText(d, id, { note: text || null }), () => setNoteOpen(false))}
      />
      <TextSheet
        visible={explOpen}
        title={t('invoices:explanationSheet.title')}
        label={t('invoices:explanationSheet.label')}
        help={t('invoices:explanationSheet.help')}
        initial={m.explanation.lines.join('\n')}
        maxLength={2000}
        onClose={() => setExplOpen(false)}
        onSave={(text) => {
          const same = text.trim() === m.explanation.auto.join('\n').trim();
          runWrite((d) => updateInvoiceText(d, id, { explanation: same ? null : text }), () => setExplOpen(false));
        }}
        extra={
          m.explanation.edited ? (
            <Button
              variant="ghost"
              label={t('invoices:explanationSheet.reset')}
              block
              onPress={() => runWrite((d) => updateInvoiceText(d, id, { explanation: null }), () => setExplOpen(false))}
            />
          ) : null
        }
      />

      <ConfirmDialog
        visible={dialog === 'finalize'}
        title={t('invoices:s12.finalizeTitle')}
        body={t('invoices:s12.finalizeBody')}
        cancelLabel={t('common:actions.cancel')}
        confirmLabel={t('invoices:s12.finalizeConfirm')}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          finalize();
        }}
      />
      <ConfirmDialog
        visible={dialog === 'business'}
        title={t('invoices:s12.businessTitle')}
        body={t('invoices:s12.businessBody')}
        cancelLabel={t('common:actions.cancel')}
        confirmLabel={t('invoices:s12.businessConfirm')}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          router.push(routes.business({ returnToInvoice: id }));
        }}
      />
      <ConfirmDialog
        visible={dialog === 'reopen'}
        title={t('invoices:s12.reopenTitle', { number: m.label })}
        body={
          m.reopenNumber
            ? t('invoices:s12.reopenBody', { number: m.label, next: m.reopenNumber })
            : t('invoices:s12.reopenFinalizedBody', { number: m.label })
        }
        cancelLabel={t('common:actions.cancel')}
        confirmLabel={t('invoices:s12.reopenConfirm')}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          runWrite(
            (d) => reopenInvoice(d, id),
            ({ oldPdfPath }) => {
              try {
                invoiceFiles.deleteInvoicePdf(oldPdfPath);
              } catch {
                // A missing / bad path leaves nothing to delete.
              }
              showSnackbar({ message: t('invoices:s12.reopened', { number: m.reopenNumber ?? m.label }) });
            },
          );
        }}
      />
      <ConfirmDialog
        visible={dialog === 'close'}
        title={t('invoices:s12.closeTitle', { number: m.label, amount: formatUsd(m.outstandingCents) })}
        body={t('invoices:s12.closeBody')}
        cancelLabel={t('common:actions.cancel')}
        confirmLabel={t('invoices:s12.closeConfirm')}
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          runWrite(
            (d) => closeAsShortPaid(d, id),
            () => showSnackbar({ message: t('invoices:s12.closed', { number: m.label }) }),
          );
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
          if (p)
            runWrite(
              (d) => deletePayment(d, p.id),
              () => {
                haptics.tick();
                showSnackbar({ message: t('invoices:s12.paymentDeleted') });
              },
            );
        }}
      />
    </>
  );
}
