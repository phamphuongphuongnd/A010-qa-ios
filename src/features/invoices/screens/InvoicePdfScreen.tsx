/**
 * S-13 Invoice PDF (mockup 11): preview of the Letter PDF, "Email to agency" (mail composer, PDF attached, recipient
 * = billing email or empty) and "Share PDF" (share sheet, "Invoice LKS-101 - Alex Rivera.pdf"). Back from either on an
 * unsent invoice → "Did you send LKS-101?" [Not yet] [Mark as sent] with the Issue date (today, editable) → Due date.
 * The file is made when the screen opens (a sent invoice reuses its stored PDF) and again after Mark as sent.
 */
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { db, useLive } from '@/db';
import { getSettings } from '@/db/repos/settings';
import { dueDate } from '@/domain/periods';
import { formatLongDate } from '@/domain/time';
import { invoiceFiles } from '@/files';
import { t } from '@/i18n';
import { router } from '@/services/router';
import { invoicePdf } from '@/pdf/native';
import { parseId, routes } from '@/routes';
import { markInvoiceSent, updateInvoiceText } from '@/services';
import { useTheme } from '@/theme';
import { Button, ButtonBar, ConfirmDialog, DateField, EmptyState, NavBar, Screen, Txt, haptics, showSnackbar } from '@/ui';

import { PdfPreview } from '../components/PdfPreview';
import { docFromModel, type InvoiceDoc } from '../document';
import { useToday } from '../hooks';
import { invoiceDetail } from '../model';
import { runWrite } from '../run';

type FileState = { status: 'making' } | { status: 'ready'; path: string; pages: number | null } | { status: 'failed' };

/** Prints the invoice and records the path on it. */
async function makeAndStore(id: number, doc: InvoiceDoc): Promise<{ path: string; pages: number }> {
  const made = await invoicePdf.make(doc);
  runWrite((d) => updateInvoiceText(d, id, { pdfPath: made.path }));
  return made;
}

export function InvoicePdfScreen() {
  'use no memo';
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = parseId(raw);
  const today = useToday();
  const { colors } = useTheme();
  const m = useLive(() => (id ? invoiceDetail(db, id, today) : null), [id, today], ['invoices', 'invoice_lines', 'payments', 'jobs', 'agencies', 'settings']);
  const business = useLive(() => getSettings(db).business, [], ['settings']);
  const doc = m ? docFromModel(m, business, today) : null;
  const [made, setMade] = useState<{ key: string; result: FileState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [ask, setAsk] = useState(false);
  const [issuedOn, setIssuedOn] = useState(today);
  const [busy, setBusy] = useState(false);

  // A sent invoice reuses its stored PDF; otherwise the file is made once per opening (and on retry).
  const storedPath = m?.pdfPath ?? null;
  const reuse = m?.sent && storedPath && safeExists(storedPath) ? storedPath : null;
  const key = `${id}:${attempt}:${doc?.number ?? ''}`;
  useEffect(() => {
    if (reuse || id === null || !doc) return;
    let alive = true;
    makeAndStore(id, doc).then(
      (r) => alive && setMade({ key, result: { status: 'ready', path: r.path, pages: r.pages } }),
      () => alive && setMade({ key, result: { status: 'failed' } }),
    );
    return () => {
      alive = false;
    };
    // `doc` is read once per key on purpose (edits while the screen is open don't re-print).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reuse]);
  const file: FileState = reuse
    ? { status: 'ready', path: reuse, pages: null }
    : made?.key === key
      ? made.result
      : { status: 'making' };

  if (id === null || !m) {
    return (
      <Screen header={<NavBar title={t('invoices:s13.title')} />}>
        <EmptyState icon="invoices" title={t('invoices:common.notFound')} actionLabel={t('invoices:common.goBack')} onAction={() => router.back()} />
      </Screen>
    );
  }
  if (m.recon) return <Redirect href={routes.recon(id)} />;
  if (!doc) {
    return (
      <Screen header={<NavBar title={t('invoices:s13.title')} />}>
        <EmptyState icon="invoices" title={t('invoices:s13.draftFirst')} actionLabel={t('invoices:common.goBack')} onAction={() => router.back()} />
      </Screen>
    );
  }

  const afterSend = () => {
    if (!m.sent) {
      setIssuedOn(today);
      setAsk(true);
    }
  };
  const run = async (kind: 'email' | 'share') => {
    if (file.status !== 'ready' || busy) return;
    setBusy(true);
    try {
      if (kind === 'share') await invoicePdf.share(doc, file.path);
      else if ((await invoicePdf.email(doc, file.path)) === 'shared') showSnackbar({ message: t('invoices:s13.noMail') });
      afterSend();
    } catch {
      haptics.error();
      showSnackbar({ message: t('invoices:s13.failed') });
    } finally {
      setBusy(false);
    }
  };

  const markSent = () => {
    setAsk(false);
    const ok = runWrite((d) => markInvoiceSent(d, id, issuedOn));
    if (!ok) return;
    haptics.success();
    showSnackbar({ message: t('invoices:s13.sent', { number: doc.number }) });
    // The stored PDF must carry the Issue / Due dates just chosen.
    const fresh = invoiceDetail(db, id, today);
    const freshDoc = fresh ? docFromModel(fresh, getSettings(db).business, today) : null;
    if (freshDoc) makeAndStore(id, freshDoc).catch(() => {});
    router.back();
  };

  const ready = file.status === 'ready';
  return (
    <>
      <Screen
        header={<NavBar title={doc.number} />}
        footer={
          <ButtonBar row>
            <Button label={t('invoices:s13.email')} icon="mail" onPress={() => run('email')} disabled={!ready} loading={busy} />
            <Button variant="secondary" label={t('invoices:s13.share')} icon="share" onPress={() => run('share')} disabled={!ready || busy} />
          </ButtonBar>
        }
      >
        <PdfPreview doc={doc} />
        {file.status === 'making' ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={colors.brand} />
            <Txt variant="caption" color="inkMuted">
              {t('invoices:s13.making')}
            </Txt>
          </View>
        ) : file.status === 'failed' ? (
          <View style={{ gap: 8, alignItems: 'center' }}>
            <Txt variant="callout" color="danger">
              {t('invoices:s13.failed')}
            </Txt>
            <Button variant="secondary" size="sm" label={t('invoices:s13.retry')} onPress={() => setAttempt((n) => n + 1)} />
          </View>
        ) : (
          <Txt variant="caption" color="inkMuted" style={{ textAlign: 'center' }}>
            {file.pages ? t('invoices:s13.file', { file: doc.fileName, count: file.pages }) : doc.fileName}
          </Txt>
        )}
      </Screen>
      <ConfirmDialog
        visible={ask}
        title={t('invoices:s13.askTitle', { number: doc.number })}
        body={
          m.paySchedule.kind === 'net'
            ? t('invoices:s13.askBody', { count: m.jobsCount, days: m.netDays, date: formatLongDate(dueDate(issuedOn, m.netDays)) })
            : t('invoices:s13.askBodySchedule', {
                count: m.jobsCount,
                terms: m.termsText,
                date: formatLongDate(dueDate(issuedOn, m.netDays, m.paySchedule)),
              })
        }
        cancelLabel={t('invoices:s13.notYet')}
        confirmLabel={t('invoices:s13.markSent')}
        onCancel={() => setAsk(false)}
        onConfirm={markSent}
      >
        <DateField label={t('invoices:s13.issueDate')} value={issuedOn} onChange={setIssuedOn} />
      </ConfirmDialog>
    </>
  );
}

function safeExists(path: string): boolean {
  try {
    return invoiceFiles.exists(path);
  } catch {
    return false;
  }
}
