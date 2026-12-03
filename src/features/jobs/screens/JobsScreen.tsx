/**
 * S-07 Jobs (tab 2, product.md S-07, mockup 06-s-07-jobs.html): "Search job #", Upcoming · Past · All, agency filter
 * (several) + status chips, list grouped by day, swipe left → Complete (upcoming) / Delete (when allowed), + Job.
 */
import { FlashList } from '@shopify/flash-list';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { formatDayDate, formatUsd } from '@/domain';

import { db, useLive } from '@/db';
import { listAgencies } from '@/db/repos/agencies';
import { listInvoices } from '@/db/repos/invoices';
import { hasAnyJob, listJobItems, listRecentJobItems } from '@/db/repos/jobs';
import { listW2Sources } from '@/db/repos/w2';
import type { JobListItem as Job } from '@/db/repos/jobs';
import { t } from '@/i18n';
import { routes, type JobsSegment } from '@/routes';
import { appDeps } from '@/services';
import { useClock } from '@/services/clock';
import { localDateTimeOf } from '@/services/time';
import { router } from '@/services/router';
import { font, useTheme } from '@/theme';
import {
  AgencyDot,
  Card,
  ChoiceChips,
  Content,
  EmptyState,
  Fab,
  GroupLabel,
  Icon,
  ListGroup,
  ListRow,
  Screen,
  Segmented,
  Sheet,
  showSnackbar,
  TextButton,
  TitleBar,
  Txt,
  useSnackbarOffset,
  W2Chip,
} from '@/ui';

import { deleteWithUndo, errorText } from '../actions';
import { JobListRow, payerOptions, SearchBox } from '../components';
import { SwipeRow } from '../SwipeRow';
import { clearFilters, filterJobs, groupByDay, isFiltered, STATUS_FILTERS, type JobsFilter, type StatusFilter } from '../jobsList';
import { jobChipStatus, jobWhen, makeAmountReader, needsClosing } from '../model';

/** FAB 56 + 16 margin + 8 gap: the Undo snackbar sits above it. */
const FAB_CLEARANCE = 80;

/** Past / All first read: the newest jobs (~3 months for a busy interpreter); the rest when the list nears its end. */
export const RECENT_JOBS = 250;
/** perf2: Past / All grow 250 → 1,000 → everything as the list nears its end (all 3,000 at once froze 600 ms on the A13). */
export const RECENT_STEPS: readonly number[] = [RECENT_JOBS, 1000];

export function JobsScreen({ segment: segParam, agencyId: agencyParam }: { segment?: JobsSegment | null; agencyId?: number | null }) {
  const { colors, radius } = useTheme();
  const now = localDateTimeOf(useClock());
  useSnackbarOffset(FAB_CLEARANCE);
  const [filter, setFilter] = useState<JobsFilter>(() => ({
    segment: segParam ?? 'upcoming',
    payers: agencyParam ? [`a${agencyParam}`] : [],
    statuses: [],
    query: '',
  }));
  const [agencyOpen, setAgencyOpen] = useState(false);

  // A link into the tab (Today "See all", an agency's jobs) changes the params of the mounted tab.
  const [seen, setSeen] = useState({ segParam, agencyParam });
  if (seen.segParam !== segParam || seen.agencyParam !== agencyParam) {
    setSeen({ segParam, agencyParam });
    setFilter((f) => ({
      ...f,
      ...(segParam && segParam !== seen.segParam ? { segment: segParam } : {}),
      ...(agencyParam && agencyParam !== seen.agencyParam ? { payers: [`a${agencyParam}`] } : {}),
    }));
  }

  // Upcoming (the tab's default) reads only the open jobs — a few dozen, not years of history (qa/perf). Needs closing
  // is a subset of them, so its count comes from them in every segment. Past / All read the newest RECENT_JOBS first
  // (3 years took ~1.5 s to show on a Galaxy A13), then the newest 1,000, then everything as the list nears its end
  // (RECENT_STEPS) — or everything at once when a filter is on.
  const ahead = filter.segment === 'upcoming';
  const [step, setStep] = useState(0);
  const limit = RECENT_STEPS[step];
  const paged = !ahead && limit !== undefined && !isFiltered(filter);
  const openJobs = useLive(() => listJobItems(db, { statuses: ['upcoming'] }), [], ['jobs']);
  const history = useLive(() => (ahead ? null : paged ? listRecentJobItems(db, limit!) : listJobItems(db)), [ahead, paged, limit], ['jobs']);
  // A page that already holds every job (fewer than its limit) needs no next step.
  const more = paged && history !== null && history.length >= limit!;
  const jobs = history ?? openJobs;
  const anyJob = useLive(() => hasAnyJob(db), [], ['jobs']);
  const agencies = useLive(() => listAgencies(db, { includeArchived: true }), [], ['agencies']);
  const w2s = useLive(() => listW2Sources(db, { includeArchived: true }), [], ['w2_sources']);
  const lockedInvoices = useLive(
    () => new Set(listInvoices(db).filter((i) => i.status !== 'draft').map((i) => i.id)),
    [],
    ['invoices'],
  );
  const amountOf = useLive(() => makeAmountReader(db), [], ['jobs', 'expenses', 'rate_profiles', 'w2_sources', 'holidays']);

  const payers = payerOptions(agencies, w2s);
  const byKey = new Map(payers.map((p) => [p.key, p]));
  const visible = filterJobs(jobs, filter, now);
  const groups = groupByDay(visible);
  const set = (patch: Partial<JobsFilter>) => setFilter((f) => ({ ...f, ...patch }));

  const agencyLabel =
    filter.payers.length === 0
      ? t('jobs:s07.allAgencies')
      : filter.payers.length === 1
        ? (byKey.get(filter.payers[0]!)?.name ?? t('jobs:s07.allAgencies'))
        : t('jobs:s07.nAgencies', { count: filter.payers.length });

  const remove = (job: Job) => {
    try {
      deleteWithUndo(appDeps(), job.id);
    } catch (e) {
      showSnackbar({ message: errorText(e) });
    }
  };

  const renderRow = (job: Job, i: number) => {
    const p = byKey.get(job.agencyId !== null ? `a${job.agencyId}` : `w${job.w2Id}`);
    const status = jobChipStatus(job, now);
    const amount = amountOf(job);
    const open = job.status === 'upcoming';
    const deletable = !open && !(job.invoiceId !== null && lockedInvoices.has(job.invoiceId));
    const action = open ? 'complete' : deletable ? 'delete' : null;
    const run = (name: string) => {
      if (name === 'complete') router.push(routes.jobComplete(job.id));
      if (name === 'delete') remove(job);
    };
    const row = (
      <JobListRow
        agencyName={p?.name ?? '—'}
        agencyColor={p?.color ?? 'slate'}
        w2={job.w2Id !== null}
        when={jobWhen(job, { date: false })}
        status={status}
        jobNumber={job.jobNo}
        amount={amount.cents === null ? '—' : formatUsd(amount.cents)}
        est={amount.est && amount.cents !== null}
        onPress={() => router.push(routes.job(job.id))}
        accessibilityActions={action ? [{ name: action, label: t(action === 'complete' ? 'ui:job.complete' : 'common:actions.delete') }] : undefined}
        onAccessibilityAction={run}
      />
    );
    return (
      <View key={job.id} style={i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line } : undefined}>
        {action ? (
          <SwipeRow
            resetKey={job.id}
            action={(close) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  close();
                  run(action);
                }}
                style={[styles.swipeAct, { backgroundColor: action === 'complete' ? colors.brand : colors.danger }]}
              >
                <Icon name={action === 'complete' ? 'check' : 'trash'} size={22} color={action === 'complete' ? colors.onBrand : colors.onDanger} />
                <Txt style={[font(600, 14, 20), { color: action === 'complete' ? colors.onBrand : colors.onDanger }]}>
                  {action === 'complete' ? t('ui:job.complete') : t('common:actions.delete')}
                </Txt>
              </Pressable>
            )}
          >
            {row}
          </SwipeRow>
        ) : (
          row
        )}
      </View>
    );
  };

  const empty = !anyJob ? (
      <EmptyState icon="jobs" title={t('jobs:s07.noJobsTitle')} body={t('jobs:s07.noJobsBody')} />
    ) : isFiltered(filter) ? (
      <EmptyState icon="search" title={t('jobs:s07.noMatch')} actionLabel={t('jobs:s07.clearFilters')} actionVariant="secondary" onAction={() => setFilter(clearFilters)} />
    ) : (
      <EmptyState icon="jobs" title={t(`jobs:s07.empty.${filter.segment}`)} />
    );

  const needsCount = openJobs.filter((j) => needsClosing(j, now)).length;

  return (
    <Screen
      bottomInset={false}
      scroll={false}
      header={
        // B-10: search, segmented and chips stay in the centred 600 dp column on a tablet, like the list below.
        <Content>
          <TitleBar title={t('jobs:s07.title')} />
          <View style={styles.controls}>
            <SearchBox value={filter.query} onChange={(query) => set({ query })} placeholder={t('jobs:s07.search')} />
            <Segmented
              accessibilityLabel={t('jobs:s07.segmentA11y')}
              options={[
                { value: 'upcoming', label: t('jobs:s07.upcoming') },
                { value: 'past', label: t('jobs:s07.past') },
                { value: 'all', label: t('jobs:s07.all') },
              ]}
              value={filter.segment}
              onChange={(segment) => set({ segment })}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} keyboardShouldPersistTaps="handled">
            <Pressable
              onPress={() => setAgencyOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('jobs:s07.agencyFilterA11y', { value: agencyLabel })}
              style={styles.chipFrame}
            >
              <View
                style={[
                  styles.chip,
                  { borderRadius: radius.pill },
                  filter.payers.length
                    ? { backgroundColor: colors.brandSoft, borderColor: colors.brand }
                    : { backgroundColor: colors.surfaceRaised, borderColor: colors.lineStrong },
                ]}
              >
                <Icon name="sliders" size={18} color={filter.payers.length ? colors.onBrandSoft : colors.ink} />
                <Txt style={[font(500, 15, 20), { color: filter.payers.length ? colors.onBrandSoft : colors.ink }]} numberOfLines={1}>
                  {agencyLabel}
                </Txt>
                <Icon name="chev-d" size={18} color={filter.payers.length ? colors.onBrandSoft : colors.inkMuted} />
              </View>
            </Pressable>
            <ChoiceChips
              accessibilityLabel={t('jobs:s07.statusA11y')}
              options={STATUS_FILTERS.map((s) => ({
                value: s,
                label: s === 'needs_closing' && needsCount ? `${t(`jobs:s07.status.${s}`)} (${needsCount})` : t(`jobs:s07.status.${s}`),
              }))}
              values={filter.statuses}
              onToggle={(v: StatusFilter, on) => set({ statuses: on ? [...filter.statuses, v] : filter.statuses.filter((x) => x !== v) })}
            />
          </ScrollView>
        </Content>
      }
      overlay={<Fab label={t('jobs:fab')} accessibilityLabel={t('jobs:fabA11y')} onPress={() => router.push(routes.jobNew())} />}
    >
      {/* Virtualised (FlashList v2): only the day groups on screen are mounted; cells of the same size class are reused. */}
      <FlashList
        data={groups}
        keyExtractor={(g) => g.date}
        getItemType={(g) => Math.min(g.jobs.length, 4)}
        keyboardShouldPersistTaps="handled"
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: FAB_CLEARANCE + 24 }}
        ItemSeparatorComponent={GroupGap}
        ListEmptyComponent={empty}
        onEndReached={more ? () => setStep((n) => Math.min(n + 1, RECENT_STEPS.length)) : undefined}
        onEndReachedThreshold={2}
        renderItem={({ item }) => (
          <View style={{ gap: 6 }}>
            <View style={{ paddingTop: 8 }}>
              <GroupLabel label={formatDayDate(item.date)} />
            </View>
            <Card flush>{item.jobs.map(renderRow)}</Card>
          </View>
        )}
      />

      <Sheet
        visible={agencyOpen}
        onClose={() => setAgencyOpen(false)}
        title={t('jobs:s07.agencySheet')}
        footer={<TextButton label={t('jobs:s07.showAll')} onPress={() => (set({ payers: [] }), setAgencyOpen(false))} />}
      >
        <ListGroup>
          {payers.map((p) => {
            const on = filter.payers.includes(p.key);
            return (
              <ListRow
                key={p.key}
                title={p.name}
                left={<AgencyDot color={p.color} />}
                right={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {p.kind === 'w2' ? <W2Chip /> : null}
                    <Icon name={on ? 'check' : 'plus'} size={20} color={on ? colors.brand : colors.inkMuted} />
                  </View>
                }
                accessibilityLabel={`${p.name}, ${on ? t('jobs:a11y.selected') : t('jobs:a11y.notSelected')}`}
                onPress={() => set({ payers: on ? filter.payers.filter((k) => k !== p.key) : [...filter.payers, p.key] })}
              />
            );
          })}
        </ListGroup>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: 16, gap: 8 },
  chipRow: { paddingHorizontal: 16, columnGap: 8, alignItems: 'center' },
  chipFrame: { minHeight: 48, justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderWidth: 1 },
  swipeAct: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
});

/** 8 dp between day groups (what `gap: 8` gave the FlatList). */
function GroupGap() {
  return <View style={{ height: 8 }} />;
}
