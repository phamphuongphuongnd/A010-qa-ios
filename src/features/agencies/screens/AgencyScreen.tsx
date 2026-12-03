/**
 * S-09 Agency — create (`id` = new) and overview / edit (mockup 07): name, colour, billing contact, "Rules in plain
 * English", the six Rate profile pages, "Try a job", Save (asks "Recalculate…?" when closed jobs sit on Draft
 * invoices), Archive / Unarchive, Delete (only without jobs). The draft lives in ./draft.ts while the pages are open.
 */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { t as tg } from '@/i18n';

import { describeProfile } from '@/domain';
import { db } from '@/db';
import { getAgencyWithRules } from '@/db/repos/agencies';
import { AGENCY_SECTIONS, routes, type AgencySection } from '@/routes';
import { appDeps } from '@/services';
import { router } from '@/services/router';
import {
  Button,
  Card,
  ConfirmDialog,
  Footnote,
  haptics,
  ListGroup,
  ListRow,
  NavBar,
  Screen,
  SectionHeader,
  showSnackbar,
  TextButton,
  TextField,
  Txt,
} from '@/ui';

import { ColorPicker } from '../components/ColorPicker';
import { RulePreview } from '../components/RulePreview';
import { useLeave } from '../components/useLeave';
import {
  NEW_KEY,
  clearDraft,
  draftFromAgency,
  isDraftDirty,
  newAgencyDraft,
  rulesChanged,
  updateDraft,
  useAgencyDraft,
  withName,
  type AgencyFields,
} from '../draft';
import { todayLocal, useAgencyMeta, useHolidays, usedColors } from '../hooks';
import { jobsToRecalculate, removeAgency, saveAgency, setAgencyArchived } from '../save';
import { sectionSummary } from '../summary';
import { firstInvalidSection, validateFields, type Errors } from '../validate';

export function AgencyScreen({ agencyId, firstRun = false }: { agencyId: number | null; firstRun?: boolean }) {
  const { t } = useTranslation('agencies');
  const key = agencyId == null ? NEW_KEY : String(agencyId);
  const today = todayLocal();
  const draft = useAgencyDraft(key, () => {
    if (agencyId == null) return newAgencyDraft(today, usedColors(db));
    const a = getAgencyWithRules(db, agencyId);
    return a ? draftFromAgency(a, a.rules) : null;
  });
  const meta = useAgencyMeta(agencyId);
  const holidays = useHolidays(Number(today.slice(0, 4)));
  const [errors, setErrors] = useState<Errors>({});
  const [ask, setAsk] = useState<null | 'recalc' | 'delete'>(null);
  const [recalcCount, setRecalcCount] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const dirty = draft ? isDraftDirty(draft) : false;
  const { guard, leave } = useLeave(dirty);

  // The draft ends with this screen (saved or discarded); the pages above it keep it while S-09 is mounted.
  useEffect(() => () => clearDraft(key), [key]);

  if (!draft) {
    return (
      <Screen header={<NavBar title={t('s09.title')} />}>
        <Txt color="inkMuted">{t('s09.notFound')}</Txt>
      </Screen>
    );
  }

  const isNew = agencyId == null;
  const setField = <K extends keyof AgencyFields>(k: K, v: AgencyFields[K]) => {
    updateDraft(key, (d) => (k === 'name' ? withName(d, v as string) : { ...d, fields: { ...d.fields, [k]: v } }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: '' }));
  };

  const finishSave = (recalculate: boolean) => {
    try {
      const id = saveAgency(appDeps(), agencyId, draft, { recalculate });
      haptics.success();
      showSnackbar({ message: isNew ? t('s09.created', { name: draft.fields.name.trim() }) : t('s09.saved') });
      leave(() => {
        clearDraft(key);
        if (firstRun) router.dismissTo(routes.today());
        else router.back();
      });
      return id;
    } catch {
      showSnackbar({ message: t('s09.saveFailed') });
      return null;
    }
  };

  const onSave = () => {
    const e = validateFields(draft.fields);
    setErrors(e);
    if (Object.keys(e).length) {
      haptics.error();
      scroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    const bad = firstInvalidSection(draft.rules, draft.fields.isPortal);
    if (bad) {
      haptics.error();
      showSnackbar({ message: t('s09.fixSection', { section: t(`sections.${bad}`) }) });
      router.push(routes.agencySection(agencyId ?? NEW_KEY, bad));
      return;
    }
    const n = !isNew && rulesChanged(draft) ? jobsToRecalculate(appDeps(), agencyId) : 0;
    if (n > 0) {
      setRecalcCount(n);
      setAsk('recalc');
      return;
    }
    finishSave(false);
  };

  const archived = !!meta.agency?.archivedAt;
  const toggleArchive = () => {
    if (agencyId == null) return;
    setAgencyArchived(appDeps(), agencyId, !archived);
    showSnackbar({
      message: archived ? t('s09.unarchived') : t('s09.archivedMsg'),
      actions: [{ label: t('undo'), onPress: () => setAgencyArchived(appDeps(), agencyId, archived) }],
    });
  };

  return (
    <>
      <Screen
        scrollRef={scroll}
        header={<NavBar title={draft.fields.name.trim() || t('s09.newTitle')} right={<TextButton label={tg('common:actions.save')} onPress={onSave} testID="agency-save" />} />}
      >
        <View style={{ gap: 16 }}>
          <TextField
            label={t('s09.name')}
            value={draft.fields.name}
            onChangeText={(v) => setField('name', v)}
            error={errors.name || null}
            autoCapitalize="words"
            maxLength={80}
            testID="agency-name"
          />
          <ColorPicker label={t('s09.color')} value={draft.fields.color} onChange={(c) => setField('color', c)} />
          <TextField
            label={t('s09.billingEmail')}
            optional
            value={draft.fields.billingEmail}
            onChangeText={(v) => setField('billingEmail', v)}
            error={errors.billingEmail || null}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextField label={t('s09.billingAddress')} optional multiline value={draft.fields.billingAddress} onChangeText={(v) => setField('billingAddress', v)} />
          <TextField label={t('s09.contactName')} optional value={draft.fields.contactName} onChangeText={(v) => setField('contactName', v)} autoCapitalize="words" />
          <TextField label={t('s09.contactPhone')} optional value={draft.fields.contactPhone} onChangeText={(v) => setField('contactPhone', v)} keyboardType="phone-pad" />
        </View>

        <View style={{ gap: 12 }}>
          <SectionHeader title={t('s09.rulesTitle')} />
          <Card>
            <Txt variant="callout" testID="rules-plain">
              {describeProfile(draft.rules, { portal: draft.fields.isPortal })}
            </Txt>
          </Card>
        </View>

        <ListGroup>
          {AGENCY_SECTIONS.map((s: AgencySection) => (
            <ListRow
              key={s}
              title={t(`sections.${s}`)}
              subtitle={sectionSummary(s, draft.rules, draft.fields.isPortal)}
              chevron
              onPress={() => router.push(routes.agencySection(agencyId ?? NEW_KEY, s))}
              testID={`section-${s}`}
            />
          ))}
        </ListGroup>

        <View style={{ gap: 12 }}>
          <SectionHeader title={t('preview.title')} />
          <RulePreview rules={draft.rules} holidays={holidays.set} today={today} agencyName={draft.fields.name.trim()} />
        </View>

        {!isNew ? (
          <View style={{ gap: 8 }}>
            <Button variant="secondary" block label={archived ? t('s09.unarchive') : t('s09.archive')} onPress={toggleArchive} testID="agency-archive" />
            {meta.jobCount === 0 ? (
              <Button variant="dangerGhost" icon="trash" block label={t('s09.delete')} onPress={() => setAsk('delete')} testID="agency-delete" />
            ) : (
              <Footnote>{t('s09.deleteOnlyEmpty')}</Footnote>
            )}
            {!archived ? <Footnote>{t('s09.archiveHelp')}</Footnote> : null}
          </View>
        ) : null}
      </Screen>
      {guard}
      <ConfirmDialog
        visible={ask === 'recalc'}
        title={t('s09.recalcTitle')}
        body={t('s09.recalcBody', { count: recalcCount })}
        cancelLabel={t('s09.keepOld')}
        confirmLabel={t('s09.recalculate')}
        onCancel={() => {
          setAsk(null);
          finishSave(false);
        }}
        onConfirm={() => {
          setAsk(null);
          finishSave(true);
        }}
      />
      <ConfirmDialog
        visible={ask === 'delete'}
        title={t('s09.deleteTitle', { name: draft.fields.name.trim() })}
        body={t('s09.deleteBody')}
        confirmLabel={tg('common:actions.delete')}
        destructive
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          setAsk(null);
          if (agencyId != null && removeAgency(appDeps(), agencyId)) {
            showSnackbar({ message: t('s09.deleted') });
            leave(() => {
              clearDraft(key);
              router.back();
            });
          } else {
            showSnackbar({ message: t('s09.deleteRefused') });
          }
        }}
      />
    </>
  );
}
