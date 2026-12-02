/**
 * S-16a Export CSV (sheet, mockup 13): Year + File (Jobs · Payments · Expenses & miles · CEUs) → share sheet, one
 * file per export ("terpbook-jobs-2026.csv").
 */
import { useState } from 'react';
import { View } from 'react-native';

import { shareCsv } from '@/csv/native';
import { db, useLive } from '@/db';
import { useToday } from '@/features/invoices/hooks';
import { t } from '@/i18n';
import { router } from '@/services/router';
import { useTheme } from '@/theme';
import { Button, ChoiceChips, FieldShell, Footnote, Icon, ListGroup, ListRow, SheetFrame, Txt, haptics, showSnackbar } from '@/ui';

import { buildCsv, CSV_KINDS, csvFileName, EXPENSE_COLUMNS, exportYears, JOB_COLUMNS, PAYMENT_COLUMNS, CEU_COLUMNS, type CsvKind } from '../csvData';

const COLUMNS: Record<CsvKind, readonly string[]> = { jobs: JOB_COLUMNS, payments: PAYMENT_COLUMNS, expenses: EXPENSE_COLUMNS, ceus: CEU_COLUMNS };

/** "date, agency_or_employer, income_type, job_number … invoice_status". */
export function columnsHint(kind: CsvKind): string {
  const c = COLUMNS[kind];
  return c.length > 5 ? `${c.slice(0, 4).join(', ')} … ${c[c.length - 1]}` : c.join(', ');
}

export function ExportSheet() {
  'use no memo';
  const today = useToday();
  const { colors } = useTheme();
  const years = useLive(() => exportYears(db, today), [today], ['jobs', 'payments', 'ceu_entries']);
  const [year, setYear] = useState(years[0] ?? Number(today.slice(0, 4)));
  const [kind, setKind] = useState<CsvKind>('jobs');
  const [busy, setBusy] = useState(false);
  const file = csvFileName(kind, year);

  const run = async () => {
    setBusy(true);
    try {
      await shareCsv(file, buildCsv(db, kind, year, today), t('invoices:s16a.shareTitle', { file }));
      router.back();
    } catch {
      haptics.error();
      showSnackbar({ message: t('invoices:s16a.failed') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SheetFrame
      title={t('invoices:s16a.title')}
      subtitle={t('invoices:s16a.subtitle')}
      footer={<Button label={t('invoices:s16a.export')} icon="share" block loading={busy} onPress={run} />}
    >
      <View style={{ gap: 16 }}>
        <FieldShell label={t('invoices:s16a.year')}>
          <ChoiceChips<string>
            accessibilityLabel={t('invoices:s16a.year')}
            options={years.map((y) => ({ value: String(y), label: String(y) }))}
            value={String(year)}
            onChange={(v) => setYear(Number(v))}
          />
        </FieldShell>
        <View style={{ gap: 8 }}>
          <Txt variant="label">{t('invoices:s16a.file')}</Txt>
          <ListGroup>
            {CSV_KINDS.map((k) => (
              <ListRow
                key={k}
                title={t(`invoices:s16a.kinds.${k}`)}
                subtitle={t(`invoices:s16a.desc.${k}`)}
                onPress={() => {
                  haptics.tick();
                  setKind(k);
                }}
                right={k === kind ? <Icon name="check" size={22} color={colors.brand} /> : <View style={{ width: 22 }} />}
                accessibilityLabel={`${t(`invoices:s16a.kinds.${k}`)}, ${t(`invoices:s16a.desc.${k}`)}${k === kind ? ', ✓' : ''}`}
              />
            ))}
          </ListGroup>
        </View>
        <Txt variant="caption" color="inkMuted">
          {t('invoices:s16a.hint', { file, columns: columnsHint(kind) })}
        </Txt>
        <Footnote />
      </View>
    </SheetFrame>
  );
}
