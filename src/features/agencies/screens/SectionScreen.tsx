/**
 * S-09a–S-09f: one Rate profile page of the agency being edited (mockup 08). The page edits a local copy; "Done"
 * checks it and writes it into the S-09 draft (nothing is saved to the database until S-09 Save). Back with changes
 * → "Discard changes?".
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { RateProfile } from '@/domain/types';
import { db } from '@/db';
import { getAgencyWithRules } from '@/db/repos/agencies';
import type { AgencySection } from '@/routes';
import { router } from '@/services/router';
import { haptics, NavBar, Screen, TextButton, Txt } from '@/ui';

import { useLeave } from '../components/useLeave';
import { NEW_KEY, draftFromAgency, newAgencyDraft, updateDraft, useAgencyDraft } from '../draft';
import { todayLocal, usedColors } from '../hooks';
import { validateSection, type Errors } from '../validate';
import { CancellationsPage } from './sections/CancellationsPage';
import { HoursPage } from './sections/HoursPage';
import { InvoicingPage } from './sections/InvoicingPage';
import { RatesPage } from './sections/RatesPage';
import { SurchargesPage } from './sections/SurchargesPage';
import { TravelPage } from './sections/TravelPage';

/** What a page edits: the rules, plus the portal flag (S-09f). */
export interface PageValue {
  rules: RateProfile;
  isPortal: boolean;
}

export interface PageProps {
  value: PageValue;
  onChange: (v: PageValue) => void;
  errors: Errors;
}

const PAGES: Record<AgencySection, (p: PageProps) => React.JSX.Element> = {
  rates: RatesPage,
  hours: HoursPage,
  surcharges: SurchargesPage,
  cancellations: CancellationsPage,
  travel: TravelPage,
  invoicing: InvoicingPage,
};

export function SectionScreen({ agencyId, section }: { agencyId: number | null; section: AgencySection }) {
  const { t } = useTranslation('agencies');
  const key = agencyId == null ? NEW_KEY : String(agencyId);
  const draft = useAgencyDraft(key, () => {
    if (agencyId == null) return newAgencyDraft(todayLocal(), usedColors(db));
    const a = getAgencyWithRules(db, agencyId);
    return a ? draftFromAgency(a, a.rules) : null;
  });
  const [value, setValue] = useState<PageValue | null>(() => (draft ? { rules: draft.rules, isPortal: draft.fields.isPortal } : null));
  const [errors, setErrors] = useState<Errors>({});
  const dirty = !!draft && !!value && JSON.stringify(value) !== JSON.stringify({ rules: draft.rules, isPortal: draft.fields.isPortal });
  const { guard, leave } = useLeave(dirty);

  if (!draft || !value) {
    return (
      <Screen header={<NavBar title={t(`sections.${section}`)} />}>
        <Txt color="inkMuted">{t('s09.notFound')}</Txt>
      </Screen>
    );
  }

  const Page = PAGES[section];
  const onChange = (v: PageValue) => {
    setValue(v);
    if (Object.keys(errors).length) setErrors(validateSection(section, v.rules, v.isPortal));
  };
  const done = () => {
    const e = validateSection(section, value.rules, value.isPortal);
    setErrors(e);
    if (Object.keys(e).length) {
      haptics.error();
      return;
    }
    updateDraft(key, (d) => ({ ...d, rules: value.rules, fields: { ...d.fields, isPortal: value.isPortal } }));
    leave(() => router.back());
  };

  return (
    <>
      <Screen header={<NavBar title={t(`sections.${section}`)} right={<TextButton label={t('done')} onPress={done} testID="section-done" />} />}>
        <View style={{ gap: 24 }}>
          <Page value={value} onChange={onChange} errors={errors} />
        </View>
      </Screen>
      {guard}
    </>
  );
}
