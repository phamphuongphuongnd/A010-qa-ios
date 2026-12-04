/**
 * S-13 on-screen preview of the invoice PDF (mockup 11/12): a white "paper" card drawn natively from the same
 * `InvoiceDoc` as the HTML (the app has no WebView). Paper colours stay light in dark mode, like the printout.
 */
import { Fragment } from 'react';
import { StyleSheet, useWindowDimensions, View, type TextStyle } from 'react-native';

import { formatUsd } from '@/domain/money';
import { formatLongDate } from '@/domain/time';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import { amountRowStacked, Txt } from '@/ui';

import type { InvoiceDoc } from '../document';
import { useProgressiveGroups } from '../hooks';

export function PdfPreview({ doc }: { doc: InvoiceDoc }) {
  const groups = useProgressiveGroups(doc.groups);
  // iOS QA iOS-04: at Accessibility XL the name column shrank to one letter per line beside the INVOICE block.
  const stacked = amountRowStacked(useWindowDimensions().fontScale);
  const { colors, radius, shadows } = useTheme();
  const ink: TextStyle = { color: colors.paperInk };
  const muted: TextStyle = { color: colors.paperMuted };
  const small: TextStyle = { fontSize: 12, lineHeight: 16 };
  const cap: TextStyle = { fontSize: 10, lineHeight: 14, letterSpacing: 1, textTransform: 'uppercase', color: colors.paperMuted };
  const f = doc.from;
  const name = f.yourName.trim() || f.businessName.trim();
  const fromRows = [
    f.yourName.trim() && f.businessName.trim() ? f.businessName.trim() : '',
    f.credentials.trim(),
    f.address.trim(),
    [f.email.trim(), f.phone.trim()].filter(Boolean).join(' · '),
    f.ein.trim() ? t('invoices:pdf.ein', { ein: f.ein.trim() }) : '',
  ].filter(Boolean);
  const billRows = [doc.billTo.contact, doc.billTo.address, doc.billTo.email].filter((x): x is string => !!x && x.trim() !== '');
  const meta: [string, string][] = [
    [t('invoices:pdf.number'), doc.number],
    [t('invoices:pdf.issueDate'), formatLongDate(doc.issuedOn)],
    [t('invoices:pdf.dueDate'), formatLongDate(doc.dueOn)],
    [t('invoices:pdf.period'), doc.periodLabel],
  ];
  return (
    <View
      style={[styles.paper, { backgroundColor: colors.paper, borderRadius: radius.xs, boxShadow: shadows.raised }]}
      accessible
      accessibilityLabel={`${t('invoices:pdf.invoice')} ${doc.number}, ${doc.billTo.name}, ${doc.periodLabel}, ${t('invoices:pdf.balanceDue')} ${formatUsd(doc.balanceCents)}`}
    >
      <View style={[styles.head, stacked ? { flexDirection: 'column' } : null]}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Txt variant="bodyStrong" style={ink}>
            {name}
          </Txt>
          {fromRows.map((r, i) => (
            <Txt key={i} style={[small, muted]}>
              {r}
            </Txt>
          ))}
        </View>
        <View style={{ alignItems: stacked ? 'flex-start' : 'flex-end', gap: 2 }}>
          <Txt variant="title" weight={700} style={[ink, { letterSpacing: 1.5 }]}>
            {t('invoices:pdf.invoice')}
          </Txt>
          {meta.map(([k, v]) => (
            <Txt key={k} style={[small, muted]}>
              {k} <Txt weight={600} style={[small, ink]}>{v}</Txt>
            </Txt>
          ))}
        </View>
      </View>
      <View style={{ gap: 2 }}>
        <Txt weight={700} style={cap}>{t('invoices:pdf.billTo')}</Txt>
        <Txt weight={600} style={[small, ink]}>{doc.billTo.name}</Txt>
        {billRows.map((r, i) => (
          <Txt key={i} style={[small, muted]}>
            {r}
          </Txt>
        ))}
      </View>
      <View style={[styles.rule, { borderColor: colors.paperInk }]} />
      {groups.map((g) => (
        <View key={g.group} style={{ gap: 4 }}>
          <Txt weight={700} style={cap}>{g.label}</Txt>
          {g.lines.map((l) => (
            <Fragment key={l.id}>
              <View style={[styles.line, { borderBottomColor: colors.paperLine }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt style={[small, ink]}>
                    {[l.title, l.jobNo, l.pdfType].filter(Boolean).join(' · ')}
                  </Txt>
                  {g.group !== 'expense' ? (
                    <Txt style={[small, muted]}>
                      {[l.pdfTime, l.pdfQty && l.pdfRate ? `${l.pdfQty} × ${l.pdfRate}` : ''].filter(Boolean).join(' · ')}
                    </Txt>
                  ) : null}
                  {l.pdfRemark ? <Txt style={[small, muted, { fontStyle: 'italic' }]}>{l.pdfRemark}</Txt> : null}
                </View>
                <Txt style={[small, ink]}>{formatUsd(l.amountCents)}</Txt>
              </View>
            </Fragment>
          ))}
          <View style={styles.sub}>
            <Txt weight={600} style={[small, ink]}>{t('invoices:pdf.subtotal', { group: g.label })}</Txt>
            <Txt weight={600} style={[small, ink]}>{formatUsd(g.totalCents)}</Txt>
          </View>
        </View>
      ))}
      <View style={{ gap: 2 }}>
        <Row label={t('invoices:pdf.total')} value={formatUsd(doc.totalCents)} style={[small, ink]} />
        <Row label={t('invoices:pdf.paymentsReceived')} value={formatUsd(doc.paidCents)} style={[small, ink]} />
        <View style={[styles.rule, { borderColor: colors.paperInk }]} />
        <Row label={t('invoices:pdf.balanceDue')} value={formatUsd(doc.balanceCents)} style={[ink, { fontSize: 15, lineHeight: 20 }]} weight={700} />
      </View>
      {doc.explanation ? (
        <View style={{ gap: 2 }}>
          <Txt weight={700} style={cap}>{t('invoices:pdf.explanation')}</Txt>
          {doc.explanation.map((s, i) => (
            <Txt key={i} style={[small, ink]}>
              {s}
            </Txt>
          ))}
        </View>
      ) : null}
      {doc.paymentInstructions ? (
        <View style={{ gap: 2 }}>
          <Txt weight={700} style={cap}>{t('invoices:pdf.paymentInstructions')}</Txt>
          <Txt style={[small, ink]}>{doc.paymentInstructions}</Txt>
        </View>
      ) : null}
      {doc.footer ? <Txt style={[small, ink]}>{doc.footer}</Txt> : null}
      {doc.note ? (
        <View style={{ gap: 2 }}>
          <Txt weight={700} style={cap}>{t('invoices:pdf.note')}</Txt>
          <Txt style={[small, ink]}>{doc.note}</Txt>
        </View>
      ) : null}
      <Txt style={[muted, { fontSize: 10, lineHeight: 14, textAlign: 'center' }]}>{t('invoices:pdf.footer')}</Txt>
    </View>
  );
}

function Row({ label, value, style, weight }: { label: string; value: string; style: TextStyle | TextStyle[]; weight?: 700 }) {
  return (
    <View style={styles.sub}>
      <Txt weight={weight} style={style}>
        {label}
      </Txt>
      <Txt weight={weight} style={style}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { padding: 16, gap: 12 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' },
  rule: { borderTopWidth: 1 },
  line: { flexDirection: 'row', gap: 8, paddingBottom: 4, borderBottomWidth: 1 },
  sub: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
