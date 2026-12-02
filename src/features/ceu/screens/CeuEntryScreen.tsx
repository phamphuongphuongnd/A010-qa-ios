/** S-18a CEU entry (mockup 14): Title (required), Provider, Date, CEUs (0.1–10, one decimal), Category PS / GS, Note; Save / Delete. */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { db } from '@/db';
import { createCeuEntry, deleteCeuEntry, getCeuEntry, updateCeuEntry } from '@/db/repos/ceu';
import type { CeuCategory } from '@/db/schema';
import { localDateOf } from '@/services/time';
import { router } from '@/services/router';
import { Button, ConfirmDialog, DateField, FieldShell, haptics, NavBar, Screen, Segmented, showSnackbar, TextButton, TextField, Txt } from '@/ui';

import { NumberField } from '@/features/agencies/components/NumberField';
import { useLeave } from '@/features/agencies/components/useLeave';

import { ceuFormOf, ceuRow, emptyCeuForm, validateCeu, type CeuForm } from '../ceu';

export function CeuEntryScreen({ entryId }: { entryId: number | null }) {
  const { t } = useTranslation('system');
  const [initial] = useState<CeuForm | null>(() => {
    if (entryId == null) return emptyCeuForm(localDateOf(new Date()));
    const e = getCeuEntry(db, entryId);
    return e ? ceuFormOf(e) : null;
  });
  const [f, setF] = useState<CeuForm | null>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [askDelete, setAskDelete] = useState(false);
  const { guard, leave } = useLeave(JSON.stringify(f) !== JSON.stringify(initial));

  if (!f) {
    return (
      <Screen header={<NavBar title={t('s18a.title')} />}>
        <Txt color="inkMuted">{t('s18a.notFound')}</Txt>
      </Screen>
    );
  }
  const set = (patch: Partial<CeuForm>) => {
    const next = { ...f, ...patch };
    setF(next);
    if (Object.keys(errors).length) setErrors(validateCeu(next));
  };
  const save = () => {
    const e = validateCeu(f);
    setErrors(e);
    if (Object.keys(e).length) {
      haptics.error();
      return;
    }
    if (entryId == null) createCeuEntry(db, ceuRow(f));
    else updateCeuEntry(db, entryId, ceuRow(f));
    showSnackbar({ message: t('s18a.saved') });
    leave(() => router.back());
  };

  return (
    <>
      <Screen header={<NavBar title={t('s18a.title')} right={<TextButton label={t('save')} onPress={save} testID="ceu-save" />} />}>
        <View style={{ gap: 16 }}>
          <TextField label={t('s18a.titleField')} value={f.title} onChangeText={(title) => set({ title })} error={errors.title || null} maxLength={120} testID="ceu-title" />
          <TextField label={t('s18a.provider')} optional value={f.provider} onChangeText={(provider) => set({ provider })} maxLength={120} />
          <DateField label={t('s18a.date')} value={f.date} onChange={(date) => set({ date })} />
          <NumberField label={t('s18a.ceus')} help={t('s18a.ceusHelp')} decimals={1} max={99} value={f.ceus} onChangeValue={(ceus) => set({ ceus })} error={errors.ceus || null} testID="ceu-ceus" />
          <FieldShell label={t('s18a.category')}>
            <Segmented<CeuCategory>
              accessibilityLabel={t('s18a.category')}
              options={[
                { value: 'PS', label: t('s18a.ps') },
                { value: 'GS', label: t('s18a.gs') },
              ]}
              value={f.category}
              onChange={(category) => set({ category })}
            />
          </FieldShell>
          <TextField label={t('s18a.note')} optional multiline maxLength={300} value={f.note} placeholder={t('s18a.notePlaceholder')} onChangeText={(note) => set({ note })} />
        </View>
        {entryId != null ? <Button variant="dangerGhost" icon="trash" block label={t('s18a.delete')} onPress={() => setAskDelete(true)} /> : null}
      </Screen>
      {guard}
      <ConfirmDialog
        visible={askDelete}
        title={t('s18a.deleteTitle', { title: f.title.trim() })}
        body={t('s18a.deleteBody')}
        confirmLabel={t('s18a.delete')}
        destructive
        onCancel={() => setAskDelete(false)}
        onConfirm={() => {
          setAskDelete(false);
          if (entryId != null) deleteCeuEntry(db, entryId);
          showSnackbar({ message: t('s18a.deleted') });
          leave(() => router.back());
        }}
      />
    </>
  );
}
