/**
 * S-18 CEU log (mockup 14): cycle card "Cycle Jan 1, 2024 – Dec 31, 2027 · 2.0 of 8.0 CEUs · PS 1.6 of 6.0" with Edit
 * (dates, Required total, Required PS), the courses newest first, "+ CEU".
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatLongDate } from '@/domain';
import { db, markTablesChanged } from '@/db';
import { updateSettings } from '@/db/repos/settings';
import { routes } from '@/routes';
import { router } from '@/services/router';
import { Button, Card, DateField, EmptyState, Footnote, IconButton, ListGroup, ListRow, NavBar, ProgressBar, Screen, SectionHeader, Sheet, Tag, TextButton, Txt } from '@/ui';

import { NumberField } from '@/features/agencies/components/NumberField';
import { TwoCol } from '@/features/agencies/components/TwoCol';

import { formatCeus, validateCycle } from '../ceu';
import { useCeuLog } from '../hooks';
import type { CeuCycle } from '@/db/repos/settings';

export function CeuLogScreen() {
  const { t } = useTranslation('system');
  const log = useCeuLog();
  const [editing, setEditing] = useState(false);
  const { cycle, progress } = log;

  return (
    <>
      <Screen
        header={<NavBar title={t('s18.title')} right={<IconButton icon="plus" tone="brand" accessibilityLabel={t('s18.add')} onPress={() => router.push(routes.ceuNew())} />} />}
      >
        <Card>
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Txt variant="callout" color="inkMuted" style={{ flex: 1 }}>
                {t('s18.cycle', { start: formatLongDate(cycle.start), end: formatLongDate(cycle.end) })}
              </Txt>
              <TextButton label={log.cycleSet ? t('s18.edit') : t('s18.setCycle')} onPress={() => setEditing(true)} testID="ceu-edit-cycle" />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <Txt variant="title">{t('s18.ofTotal', { done: formatCeus(progress.totalTenths), required: formatCeus(cycle.requiredTenths) })}</Txt>
              <Txt variant="callout" color="inkMuted">{`${progress.percent}%`}</Txt>
            </View>
            <ProgressBar parts={[progress.totalShare]} accessibilityLabel={t('s18.totalA11y', { percent: progress.percent })} />
            <Txt variant="callout">{t('s18.ps', { done: formatCeus(progress.psTenths), required: formatCeus(cycle.psRequiredTenths) })}</Txt>
            <ProgressBar parts={[progress.psShare]} />
            <Footnote>{t('s18.checkRules')}</Footnote>
          </View>
        </Card>

        <View style={{ gap: 12 }}>
          <SectionHeader title={t('s18.courses')} />
          {log.entries.length ? (
            <ListGroup>
              {log.entries.map((e) => (
                <ListRow
                  key={e.id}
                  title={e.title}
                  subtitle={[e.provider, formatLongDate(e.date)].filter(Boolean).join(' · ')}
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Txt variant="bodyStrong">{formatCeus(e.ceusTenths)}</Txt>
                      <Tag label={e.category} />
                    </View>
                  }
                  onPress={() => router.push(routes.ceuEntry(e.id))}
                  accessibilityLabel={t('s18.rowA11y', { title: e.title, date: formatLongDate(e.date), ceus: formatCeus(e.ceusTenths), category: e.category })}
                />
              ))}
            </ListGroup>
          ) : (
            <EmptyState icon="book" title={t('s18.emptyTitle')} body={t('s18.emptyBody')} />
          )}
          <Button variant="tonal" icon="plus" block label={t('s18.addButton')} onPress={() => router.push(routes.ceuNew())} testID="ceu-add" />
        </View>
      </Screen>
      <CycleSheet visible={editing} cycle={cycle} onClose={() => setEditing(false)} />
    </>
  );
}

function CycleSheet({ visible, cycle, onClose }: { visible: boolean; cycle: CeuCycle; onClose: () => void }) {
  const { t } = useTranslation('system');
  const init = (): { start: string; end: string; required: number | null; ps: number | null } => ({ start: cycle.start, end: cycle.end, required: cycle.requiredTenths / 10, ps: cycle.psRequiredTenths / 10 });
  const [f, setF] = useState(init);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [opened, setOpened] = useState(visible);
  if (opened !== visible) {
    setOpened(visible);
    if (visible) {
      setF(init());
      setErrors({});
    }
  }
  const save = () => {
    const e = validateCycle(f);
    setErrors(e);
    if (Object.keys(e).length) return;
    updateSettings(db, {
      ceuCycle: { start: f.start, end: f.end, requiredTenths: Math.round((f.required ?? 0) * 10), psRequiredTenths: Math.round((f.ps ?? 0) * 10) },
    });
    markTablesChanged(['settings']);
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={t('s18.editCycle')} dirty={JSON.stringify(f) !== JSON.stringify(init())} footer={<Button label={t('save')} block onPress={save} />}>
      <View style={{ gap: 16 }}>
        <TwoCol>
          <DateField label={t('s18.start')} value={f.start} onChange={(start) => setF({ ...f, start })} />
          <DateField label={t('s18.end')} value={f.end} onChange={(end) => setF({ ...f, end })} error={errors.end || null} />
        </TwoCol>
        <TwoCol base={120}>
          <NumberField label={t('s18.requiredTotal')} decimals={1} value={f.required} onChangeValue={(required) => setF({ ...f, required })} error={errors.required || null} />
          <NumberField label={t('s18.requiredPs')} decimals={1} value={f.ps} onChangeValue={(ps) => setF({ ...f, ps })} error={errors.ps || null} />
        </TwoCol>
        <Footnote>{t('s18.checkRules')}</Footnote>
      </View>
    </Sheet>
  );
}
