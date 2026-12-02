/**
 * S-10 W-2 employer (VRS / school), mockup 07: Name, Color, Hourly wage, Note; "Hours and estimated pay only. No
 * invoices, not counted in set-aside."; Save · Archive / Unarchive · Delete (only without jobs).
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { t as tg } from '@/i18n';

import { db, useLive } from '@/db';
import { getW2Source } from '@/db/repos/w2';
import { jobs } from '@/db/schema';
import { appDeps } from '@/services';
import { router } from '@/services/router';
import { Button, Callout, ConfirmDialog, Footnote, MoneyField, NavBar, Screen, showSnackbar, TextButton, TextField, Txt, haptics } from '@/ui';
import { count, eq } from 'drizzle-orm';

import { ColorPicker } from '../components/ColorPicker';
import { useLeave } from '../components/useLeave';
import { nextColor } from '../draft';
import { usedColors } from '../hooks';
import { removeW2, saveW2, setW2Archived, type W2Form } from '../save';

/** Fields with a problem: a name, and a wage above $0. */
export function validateW2(f: W2Form): { name: boolean; wage: boolean } {
  return { name: !f.name.trim(), wage: !(f.wageCents && f.wageCents > 0) };
}

export function W2Screen({ w2Id }: { w2Id: number | null }) {
  const { t } = useTranslation('agencies');
  const meta = useLive(
    () => {
      if (w2Id == null) return { row: null, jobs: 0 };
      const row = getW2Source(db, w2Id);
      const n = db.select({ n: count() }).from(jobs).where(eq(jobs.w2Id, w2Id)).get()?.n ?? 0;
      return { row, jobs: Number(n) };
    },
    [w2Id],
    ['w2_sources', 'jobs'],
  );
  const [initial] = useState<W2Form | null>(() => {
    if (w2Id == null) return { name: '', color: nextColor(usedColors(db)), wageCents: null, note: '' };
    const row = getW2Source(db, w2Id);
    return row ? { name: row.name, color: row.color, wageCents: row.wageCents, note: row.note ?? '' } : null;
  });
  const [form, setForm] = useState<W2Form | null>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [askDelete, setAskDelete] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const { guard, leave } = useLeave(dirty);

  if (!form) {
    return (
      <Screen header={<NavBar title={t('s10.title')} />}>
        <Txt color="inkMuted">{t('s10.notFound')}</Txt>
      </Screen>
    );
  }
  const set = (patch: Partial<W2Form>) => setForm({ ...form, ...patch });
  const archived = !!meta.row?.archivedAt;

  const onSave = () => {
    const bad = validateW2(form);
    const e: Record<string, string> = {};
    if (bad.name) e.name = t('errors.name');
    if (bad.wage) e.wage = t('errors.rate');
    setErrors(e);
    if (Object.keys(e).length) {
      haptics.error();
      return;
    }
    saveW2(appDeps(), w2Id, form);
    showSnackbar({ message: t('s10.saved') });
    leave(() => router.back());
  };

  return (
    <>
      <Screen
        header={<NavBar title={form.name.trim() || t('s10.newTitle')} right={<TextButton label={tg('common:actions.save')} onPress={onSave} testID="w2-save" />} />}
      >
        <Callout tone="neutral" icon="info">
          {t('s10.help')}
        </Callout>
        <View style={{ gap: 16 }}>
          <TextField label={t('s10.name')} value={form.name} onChangeText={(name) => set({ name })} error={errors.name || null} autoCapitalize="words" maxLength={80} testID="w2-name" />
          <ColorPicker label={t('s09.color')} value={form.color} onChange={(color) => set({ color })} />
          <MoneyField label={t('s10.wage')} suffix={t('units.perHour')} cents={form.wageCents} onChangeCents={(wageCents) => set({ wageCents })} error={errors.wage || null} testID="w2-wage" />
          <TextField label={t('s10.note')} optional multiline maxLength={200} value={form.note} placeholder={t('s10.notePlaceholder')} onChangeText={(note) => set({ note })} privacy />
        </View>
        {w2Id != null ? (
          <View style={{ gap: 8 }}>
            <Button
              variant="secondary"
              block
              label={archived ? t('s10.unarchive') : t('s10.archive')}
              onPress={() => {
                setW2Archived(appDeps(), w2Id, !archived);
                showSnackbar({ message: archived ? t('s09.unarchived') : t('s09.archivedMsg') });
              }}
            />
            {meta.jobs === 0 ? (
              <Button variant="dangerGhost" icon="trash" block label={t('s10.delete')} onPress={() => setAskDelete(true)} />
            ) : (
              <Footnote>{t('s10.deleteOnlyEmpty')}</Footnote>
            )}
          </View>
        ) : null}
      </Screen>
      {guard}
      <ConfirmDialog
        visible={askDelete}
        title={t('s10.deleteTitle', { name: form.name.trim() })}
        confirmLabel={tg('common:actions.delete')}
        destructive
        onCancel={() => setAskDelete(false)}
        onConfirm={() => {
          setAskDelete(false);
          if (w2Id != null && removeW2(appDeps(), w2Id)) leave(() => router.back());
          else showSnackbar({ message: t('s09.deleteRefused') });
        }}
      />
    </>
  );
}
