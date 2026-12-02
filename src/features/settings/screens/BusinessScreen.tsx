/**
 * S-20 Your business info (mockup 15): what every invoice prints — name, business, credentials, address, email, phone,
 * EIN (never an SSN), payment instructions, footer — with a small live preview of the PDF header. Save.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { invoiceNumber } from '@/domain';
import { db, getSetting, markTablesChanged } from '@/db';
import { getRateProfile, listAgencies } from '@/db/repos/agencies';
import { updateSettings } from '@/db/repos/settings';
import { router } from '@/services/router';
import { useTheme } from '@/theme';
import { haptics, NavBar, Overline, Screen, showSnackbar, TextButton, TextField, Txt } from '@/ui';

import { useLeave } from '@/features/agencies/components/useLeave';

import { businessFormOf, trimBusiness, validateBusiness, type BusinessForm } from '../data';
import { t as tg } from '@/i18n';

/** "LKS-101" — the next number of the first agency that makes PDFs, for the preview. */
function sampleNumber(): string | null {
  const a = listAgencies(db).find((x) => !x.isPortal);
  if (!a) return null;
  const b = getRateProfile(db, a.id).billing;
  return invoiceNumber(b.prefix, b.nextNumber, 0);
}

export function BusinessScreen() {
  const { t } = useTranslation('system');
  const [initial] = useState<BusinessForm>(() => businessFormOf(getSetting(db, 'business')));
  const [f, setF] = useState<BusinessForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [number] = useState(sampleNumber);
  const { guard, leave } = useLeave(JSON.stringify(f) !== JSON.stringify(initial));

  const set = (k: keyof BusinessForm, v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: '' }));
  };
  const save = () => {
    const e = validateBusiness(f, (k) => tg(k as never));
    setErrors(e);
    if (Object.keys(e).length) {
      haptics.error();
      return;
    }
    updateSettings(db, { business: trimBusiness(f) });
    markTablesChanged(['settings']);
    showSnackbar({ message: t('s20.saved') });
    leave(() => router.back());
  };

  const field = (k: keyof BusinessForm, opts: Partial<React.ComponentProps<typeof TextField>> = {}) => (
    <TextField label={t(`s20.fields.${k}`)} value={f[k]} onChangeText={(v) => set(k, v)} error={errors[k] || null} testID={`business-${k}`} {...opts} />
  );

  return (
    <>
      <Screen header={<NavBar title={t('s20.title')} right={<TextButton label={t('save')} onPress={save} testID="business-save" />} />}>
        <View style={{ gap: 8 }}>
          <Overline label={t('s20.preview')} />
          <PdfHeader f={f} number={number} />
        </View>
        <View style={{ gap: 16 }}>
          {field('yourName', { help: t('s20.yourNameHelp'), autoCapitalize: 'words' })}
          {field('businessName', { optional: true, autoCapitalize: 'words' })}
          {field('credentials', { optional: true, placeholder: t('s20.credentialsPlaceholder') })}
          {field('address', { multiline: true })}
          {field('email', { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false })}
          {field('phone', { keyboardType: 'phone-pad' })}
          {field('ein', { optional: true, help: t('s20.einHelp'), placeholder: '12-3456789', keyboardType: 'numbers-and-punctuation' })}
          {field('paymentInstructions', { multiline: true, maxLength: 400, placeholder: t('s20.paymentPlaceholder') })}
          {field('invoiceFooter', { optional: true, maxLength: 200, placeholder: t('s20.footerPlaceholder') })}
        </View>
      </Screen>
      {guard}
    </>
  );
}

function PdfHeader({ f, number }: { f: BusinessForm; number: string | null }) {
  const { t } = useTranslation('system');
  const { colors, radius } = useTheme();
  const address = f.address
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join(', ');
  return (
    <View
      style={[styles.paper, { backgroundColor: colors.paper, borderColor: colors.paperLine, borderRadius: radius.md }]}
      accessible
      accessibilityLabel={t('s20.previewA11y')}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Txt variant="headline" style={{ color: colors.paperInk }}>
          {f.yourName.trim() || t('s20.yourNamePlaceholder')}
        </Txt>
        {[f.businessName, f.credentials, address].filter((s) => s.trim()).map((s) => (
          <Txt key={s} variant="caption" style={{ color: colors.paperMuted }}>
            {s.trim()}
          </Txt>
        ))}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Txt variant="overline" style={{ color: colors.paperMuted }}>
          {t('s20.invoice')}
        </Txt>
        {number ? (
          <Txt variant="bodyStrong" style={{ color: colors.paperInk }}>
            {number}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { flexDirection: 'row', gap: 12, padding: 16, borderWidth: 1 },
});
