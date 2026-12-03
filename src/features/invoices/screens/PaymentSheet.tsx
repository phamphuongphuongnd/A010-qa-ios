/**
 * S-14 Record payment (sheet, mockup 11): Amount (default = Outstanding), Date received (today), Method chips,
 * Reference (optional), Save. Full → "Paid in full" + haptic; short → "Partially paid — $120.00 outstanding"; more
 * than the balance → "This is $15.00 more than the balance" [Edit] [Save anyway]. Works for invoices and portal periods.
 */
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { db, useLive } from '@/db';
import type { PaymentMethod } from '@/db';
import { formatUsd } from '@/domain/money';
import { formatShortDate } from '@/domain/time';
import { t } from '@/i18n';
import { router } from '@/services/router';
import { parseId } from '@/routes';
import { recordPayment } from '@/services';
import { Button, ChoiceChips, ConfirmDialog, DateField, FieldShell, MoneyField, SheetFrame, TextField, Txt, haptics, showSnackbar } from '@/ui';

import { useToday } from '../hooks';
import { invoiceDetail, methodLabel, receivedBeforeIssued } from '../model';
import { runWrite } from '../run';

export const PAYMENT_METHODS: readonly PaymentMethod[] = ['direct_deposit', 'check', 'zelle', 'paypal', 'other'];

export function PaymentSheet() {
  'use no memo';
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = parseId(raw);
  const today = useToday();
  const m = useLive(() => (id ? invoiceDetail(db, id, today) : null), [id], ['invoices', 'payments']);
  const [amount, setAmount] = useState<number | null>(m?.outstandingCents ?? null);
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>('direct_deposit');
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  // B-03: a date received before the invoice was issued is almost always a typo → confirm, like the over-balance case.
  const [early, setEarly] = useState(false);
  // Saved: the discard guard must be off before leaving (A008 B-47), so Back runs after the re-render.
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) router.back();
  }, [done]);

  const title = t('invoices:s14.title');
  if (!m || id === null || (!m.canRecordPayment && !done)) {
    return (
      <SheetFrame title={title}>
        <Txt variant="callout" color="inkMuted">
          {m ? t('invoices:s14.notOpen') : t('invoices:common.notFound')}
        </Txt>
      </SheetFrame>
    );
  }
  const dirty = !done && (amount !== m.outstandingCents || date !== today || method !== 'direct_deposit' || reference.trim() !== '');
  const label = m.recon ? m.periodShort : m.label;

  const save = () => {
    const cents = amount ?? 0;
    const res = runWrite((d) => recordPayment(d, id, { amountCents: cents, receivedOn: date, method, reference: reference.trim() || null }));
    if (!res) return;
    const left = Math.max(0, m.outstandingCents - cents);
    haptics.success();
    showSnackbar({ message: left === 0 ? t('invoices:s14.paidInFull') : t('invoices:s14.partial', { amount: formatUsd(left) }) });
    setDone(true);
  };
  const onSave = () => {
    if (!amount || amount <= 0) {
      setError(t('invoices:s14.amountError'));
      haptics.error();
      return;
    }
    if (receivedBeforeIssued(date, m.issuedOn)) return setEarly(true);
    if (amount > m.outstandingCents) return setOver(true);
    save();
  };

  return (
    <SheetFrame
      title={title}
      subtitle={t('invoices:s14.subtitle', { number: label, amount: formatUsd(m.outstandingCents) })}
      dirty={dirty}
      footer={<Button label={t('invoices:s14.save')} block onPress={onSave} />}
    >
      <View style={{ gap: 16 }}>
        <MoneyField
          label={t('invoices:s14.amount')}
          cents={amount}
          onChangeCents={(c) => {
            setAmount(c);
            setError(null);
          }}
          error={error}
        />
        <DateField label={t('invoices:s14.date')} value={date} onChange={setDate} />
        <FieldShell label={t('invoices:s14.method')}>
          <ChoiceChips<PaymentMethod>
            accessibilityLabel={t('invoices:s14.method')}
            options={PAYMENT_METHODS.map((v) => ({ value: v, label: methodLabel(v) }))}
            value={method}
            onChange={(v) => {
              haptics.tick();
              setMethod(v);
            }}
          />
        </FieldShell>
        <TextField
          label={t('invoices:s14.reference')}
          optional
          value={reference}
          onChangeText={setReference}
          placeholder={t('invoices:s14.referencePlaceholder')}
          maxLength={80}
          autoCapitalize="characters"
        />
      </View>
      <ConfirmDialog
        visible={early}
        title={t('invoices:s14.earlyTitle')}
        body={t('invoices:s14.earlyBody', { date: formatShortDate(m.issuedOn ?? date) })}
        cancelLabel={t('invoices:s14.edit')}
        confirmLabel={t('invoices:s14.saveAnyway')}
        onCancel={() => setEarly(false)}
        onConfirm={() => {
          setEarly(false);
          if ((amount ?? 0) > m.outstandingCents) setOver(true);
          else save();
        }}
      />
      <ConfirmDialog
        visible={over}
        title={t('invoices:s14.overTitle', { amount: formatUsd((amount ?? 0) - m.outstandingCents) })}
        body={t('invoices:s14.overBody')}
        cancelLabel={t('invoices:s14.edit')}
        confirmLabel={t('invoices:s14.saveAnyway')}
        onCancel={() => setOver(false)}
        onConfirm={() => {
          setOver(false);
          save();
        }}
      />
    </SheetFrame>
  );
}
