/**
 * S-02 Today (tab 1, product.md S-02, mockup 02-s-02-today.html): reminder cards (backup, sample data), Needs closing
 * with quick Complete / Cancelled / No-show, Today, Next 7 days, invoices to act on, Set-aside · last 30 days, + Job.
 */
import { FlashList } from '@shopify/flash-list';
import { useDeferredValue, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { dateOf, dayOfWeek, formatPercent, formatShortDate, formatUsd, WEEKDAY_NAMES } from '@/domain';

import { db, useLive } from '@/db';
import type { JobSummary as Job } from '@/db/repos/jobs';
import { invoiceFiles } from '@/files';
import { t } from '@/i18n';
import { routes } from '@/routes';
import { loadSampleData, removeSampleData } from '@/sample';
import { appDeps } from '@/services';
import { perfDump, perfMark } from '@/perf/marks';
import { useClock } from '@/services/clock';
import { firstScreenSettled } from '@/services/startupGate';
import { localDateTimeOf } from '@/services/time';
import { router } from '@/services/router';
import { font, useTheme } from '@/theme';
import {
  AgencyName,
  Amount,
  amountRowStacked,
  Banner,
  Button,
  Card,
  CardSlice,
  ConfirmDialog,
  CountBadge,
  EmptyState,
  Fab,
  Footnote,
  Icon,
  JobCard,
  JobRow,
  ListGroupSlice,
  ProgressBar,
  Screen,
  SectionHeader,
  showSnackbar,
  StatusChip,
  TextButton,
  TitleBar,
  Txt,
  useSnackbarOffset,
} from '@/ui';

import { jobChipStatus, jobWhen, isNow, makeAmountReader, payerOf, shortPeriod } from '../jobs/model';
import { deadlineText } from '../invoices/deadline';
import { todayRest, todayTop, type TodayInvoice } from './today';

const FAB_CLEARANCE = 80;
/** Rows per slice of a list card (Next 7 days, Invoices). */
const LIST_SLICE = 5;

/** One block of the virtualised Today (perf4). `gap` = the space above it in the old ScrollView body. */
interface Block {
  key: string;
  kind: string;
  gap: number;
  render: () => ReactNode;
}

/** "Wednesday, Dec 2". */
export function todayHeading(date: string): string {
  return `${WEEKDAY_NAMES[dayOfWeek(date)]}, ${formatShortDate(date)}`;
}

function InvoiceRowToday({ inv, stacked, onOpen }: { inv: TodayInvoice; stacked: boolean; onOpen: () => void }) {
  const { colors } = useTheme();
  const overdue = inv.status === 'overdue';
  const note = overdue
    ? t('jobs:s02.overdueNote', { ref: inv.number ?? shortPeriod(inv.periodStart, inv.periodEnd), count: inv.daysOverdue })
    : inv.notEntered > 0
      ? `${shortPeriod(inv.periodStart, inv.periodEnd)} · ${t('jobs:s02.notEntered', { count: inv.notEntered })}`
      : shortPeriod(inv.periodStart, inv.periodEnd);
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={[inv.agencyName, t(`ui:status.${inv.status}`), note, inv.sendBy ? deadlineText(inv.sendBy, 'short') : null, formatUsd(inv.amountCents)].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.inv, stacked && styles.invStacked, pressed && { backgroundColor: colors.surfaceSunken }]}
    >
      <View style={stacked ? { alignSelf: 'stretch', gap: 6 } : { flex: 1, minWidth: 0, gap: 6 }}>
        <AgencyName name={inv.agencyName} color={inv.agencyColor} />
        <View style={styles.invMeta}>
          <StatusChip status={inv.status} />
          <Txt style={[font(overdue ? 600 : 400, 14, 20), { color: overdue ? colors.statusAlertFg : colors.inkMuted, flexShrink: 1 }]}>{note}</Txt>
        </View>
        {inv.sendBy ? (
          <Txt style={[font(inv.sendBy.warn ? 600 : 400, 14, 20), { color: inv.sendBy.warn ? colors.statusWarnFg : colors.inkMuted }]}>{deadlineText(inv.sendBy, 'short')}</Txt>
        ) : null}
      </View>
      <View style={{ alignItems: stacked ? 'flex-start' : 'flex-end', gap: 6 }}>
        <Amount value={formatUsd(inv.amountCents)} tone={overdue ? 'alert' : undefined} />
        {!overdue ? <Button variant="tonal" size="sm" label={t('jobs:s02.review')} onPress={onOpen} /> : null}
      </View>
    </Pressable>
  );
}

export function TodayScreen() {
  const { colors, space } = useTheme();
  // perf3: once here, not one window-size subscription per invoice row.
  const stacked = amountRowStacked(useWindowDimensions().fontScale);
  const clock = useClock();
  const now = localDateTimeOf(clock);
  const today = dateOf(now);
  useSnackbarOffset(FAB_CLEARANCE);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // perf2 (cold start): the reads of Invoices and Set aside (every invoice) follow right after the first frame (rendered
  // in the background, interruptible by a tap). perf4: what is on screen is the FlashList's business.
  const rest = useDeferredValue(true, false);
  perfMark(rest ? 'todayRestRender' : 'todayRender');
  useEffect(() => {
    perfMark(rest ? 'todayRestCommit' : 'todayCommit');
    if (rest) {
      firstScreenSettled();
      perfDump();
    }
  }, [rest]);
  const model = useLive(() => todayTop(db, now, clock), [now], ['jobs', 'agencies', 'w2_sources', 'settings']);
  // perf3: every invoice is read for "Invoices" — only with the rest, not before the first frame.
  const below = useLive(() => (rest ? todayRest(db, now) : null), [now, rest], ['agencies', 'invoices', 'payments', 'settings', 'invoice_lines', 'jobs', 'rate_profiles']);
  const amountOf = useLive(() => makeAmountReader(db), [], ['jobs', 'expenses', 'rate_profiles', 'w2_sources', 'holidays']);
  perfMark('tQueries');

  const card = (job: Job, opts: { actions: boolean; date: boolean }) => {
    const p = payerOf(db, job);
    const amount = amountOf(job);
    const live = isNow(job, now);
    return (
      <JobCard
        key={job.id}
        agencyName={p?.name ?? '—'}
        agencyColor={p?.color ?? 'slate'}
        w2={job.w2Id !== null}
        when={jobWhen(job, { date: opts.date })}
        status={jobChipStatus(job, now)}
        jobNumber={job.jobNo}
        amount={!opts.actions && amount.cents !== null ? formatUsd(amount.cents) : undefined}
        est={amount.est}
        now={live}
        onPress={() => router.push(routes.job(job.id))}
        {...(opts.actions
          ? {
              onComplete: () => router.push(routes.jobComplete(job.id)),
              onCancelled: () => router.push(routes.jobOutcome(job.id, 'cancelled')),
              onNoShow: () => router.push(routes.jobOutcome(job.id, 'no_show')),
            }
          : {})}
      />
    );
  };

  const exploreSample = () => {
    try {
      loadSampleData(appDeps());
    } catch {
      showSnackbar({ message: t('jobs:errors.generic') });
    }
  };
  const removeSample = () => {
    setConfirmRemove(false);
    try {
      const { pdfPaths } = removeSampleData(db);
      for (const p of pdfPaths) {
        try {
          invoiceFiles.deleteInvoicePdf(p);
        } catch {
          // A missing file is fine.
        }
      }
      showSnackbar({ message: t('jobs:s02.sampleRemoved') });
    } catch {
      showSnackbar({ message: t('jobs:errors.generic') });
    }
  };

  const openInvoice = (inv: TodayInvoice) => router.push(inv.kind === 'reconciliation' ? routes.recon(inv.id) : routes.invoice(inv.id));
  const fab = model.hasPayers ? <Fab label={t('jobs:fab')} accessibilityLabel={t('jobs:fabA11y')} onPress={() => router.push(routes.jobNew())} /> : null;
  const aside = below?.setAside ?? null;

  // perf4: the screen is a FlashList of blocks — only the blocks on screen are built and mounted (the rest of a busy
  // Today, 20 invoice rows + cards + Next 7 days, took ~0.85 s to mount after the first frame on a Galaxy A13). Each
  // block keeps the space the ScrollView body gave it: 24 between sections (Screen gap), 12 inside a section, 0
  // between the slices of one list card. A block is a render function: off-screen blocks never compute their rows.
  const blocks: Block[] = [];
  const top = (key: string, kind: string, render: () => ReactNode) => blocks.push({ key, kind, gap: blocks.length ? 24 : 0, render });
  const inner = (key: string, kind: string, render: () => ReactNode, gap = 12) => blocks.push({ key, kind, gap, render });
  /** A `<Card flush><ListGroup>` of rows, in slices of LIST_SLICE rows that stack into the same two frames. */
  const listCard = <T,>(key: string, rows: T[], row: (r: T) => ReactNode) => {
    for (let i = 0; i < rows.length; i += LIST_SLICE) {
      const part = rows.slice(i, i + LIST_SLICE);
      const first = i === 0;
      const last = i + LIST_SLICE >= rows.length;
      inner(`${key}:${i}`, 'rows', () => (
        <CardSlice first={first} last={last}>
          <ListGroupSlice first={first} last={last}>
            {part.map(row)}
          </ListGroupSlice>
        </CardSlice>
      ), first ? 12 : 0);
    }
  };
  const setAsideBlocks = () => {
    if (aside) {
      top('aside:h', 'header', () => <SectionHeader title={t('jobs:s02.setAside')} />);
      inner('aside', 'aside', () => (
        <Card onPress={() => router.push(routes.setAside())} accessibilityLabel={t('jobs:s02.setAsideA11y', { total: formatUsd(aside.result.totalCents), received: formatUsd(aside.result.receivedCents) })}>
          <View style={{ gap: 10 }}>
            <View style={styles.asideTop}>
              <Txt style={font(700, 28, 34)}>{formatUsd(aside.result.totalCents)}</Txt>
              <Txt style={[font(400, 15, 22), { color: colors.inkMuted }]}>{t('jobs:s02.ofReceived', { received: formatUsd(aside.result.receivedCents) })}</Txt>
            </View>
            <ProgressBar
              parts={
                aside.result.receivedCents > 0
                  ? [(aside.result.taxesCents ?? 0) / aside.result.receivedCents, (aside.result.retirementCents ?? 0) / aside.result.receivedCents]
                  : [0]
              }
            />
            <View style={styles.legend}>
              {aside.percents.taxesPercent !== null ? (
                <View style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: colors.brand }]} />
                  <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{t('jobs:s02.taxes', { percent: formatPercent(aside.percents.taxesPercent) })}</Txt>
                  <Txt style={font(600, 14, 20)}>{formatUsd(aside.result.taxesCents ?? 0)}</Txt>
                </View>
              ) : null}
              {aside.percents.retirementPercent !== null ? (
                <View style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: colors.chartW2 }]} />
                  <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>
                    {t('jobs:s02.retirement', { percent: formatPercent(aside.percents.retirementPercent) })}
                  </Txt>
                  <Txt style={font(600, 14, 20)}>{formatUsd(aside.result.retirementCents ?? 0)}</Txt>
                </View>
              ) : null}
            </View>
            <Footnote />
          </View>
        </Card>
      ));
    } else {
      top('aside:h', 'header', () => <SectionHeader title={t('jobs:s02.setAsideShort')} />);
      inner('aside', 'aside', () => (
        <Pressable onPress={() => router.push(routes.setAside())} accessibilityRole="button">
          <Banner icon="percent" title={t('jobs:s02.setAsidePrompt')} detail={t('jobs:s02.setAsidePromptBody')} />
        </Pressable>
      ));
    }
  };
  const reminderBlocks = () => {
    if (model.backupDays !== null) {
      const days = model.backupDays;
      top('backup', 'banner', () => (
        <Banner
          icon="cloud"
          title={t('jobs:s02.backupTitle')}
          detail={model.neverBackedUp ? t('jobs:s02.backupNever') : t('jobs:s02.backupDays', { count: days })}
          actionLabel={t('jobs:s02.backupAction')}
          onAction={() => router.push(routes.backup())}
        />
      ));
    }
    if (model.sampleLoaded) {
      top('sample', 'banner', () => (
        <Banner
          tone="warn"
          icon="info"
          title={t('jobs:s02.sampleTitle')}
          detail={t('jobs:s02.sampleBody')}
          actionLabel={t('jobs:s02.sampleRemove')}
          onAction={() => setConfirmRemove(true)}
        />
      ));
    }
  };

  if (!model.hasPayers) {
    top('empty', 'empty', () => (
      <View style={{ gap: 4, alignItems: 'center' }}>
        <EmptyState
          icon="hand"
          title={t('jobs:s02.noAgencyTitle')}
          body={t('jobs:s02.noAgencyBody')}
          actionLabel={t('jobs:s02.addAgency')}
          actionVariant="primary"
          onAction={() => router.push(routes.agencyNew())}
        />
        <TextButton label={t('jobs:s02.exploreSample')} onPress={exploreSample} />
      </View>
    ));
  } else if (!model.hasJobs) {
    reminderBlocks();
    top('nojobs', 'card', () => (
      <Card>
        <EmptyState icon="jobs" title={t('jobs:s02.noJobsTitle')} body={t('jobs:s02.noJobsBody')} />
      </Card>
    ));
    // Set aside needs the rest's reads (perf3): it follows the first frame, never the wrong card first.
    if (below) setAsideBlocks();
  } else {
    const nothing = model.needsClosing.length === 0 && model.today.length === 0 && model.next.length === 0;
    reminderBlocks();
    if (model.needsClosing.length) {
      top('nc:h', 'header', () => <SectionHeader title={t('jobs:s02.needsClosing')} count={<CountBadge count={model.needsClosing.length} />} />);
      for (const j of model.needsClosing) inner(`nc:${j.id}`, 'closing', () => card(j, { actions: true, date: true }));
    }
    if (model.today.length) {
      top('td:h', 'header', () => <SectionHeader title={t('jobs:s02.today')} />);
      for (const j of model.today) inner(`td:${j.id}`, 'job', () => card(j, { actions: false, date: dateOf(j.bookedStart) !== today }));
    }
    if (model.next.length) {
      top('nx:h', 'header', () => (
        <SectionHeader title={t('jobs:s02.next7')} actionLabel={t('jobs:s02.seeAll')} onAction={() => router.navigate(routes.jobs({ segment: 'upcoming' }))} />
      ));
      listCard(
        'nx',
        model.next,
        (j) => {
          const p = payerOf(db, j);
          const a = amountOf(j);
          return (
            <JobRow
              key={j.id}
              agencyName={p?.name ?? '—'}
              agencyColor={p?.color ?? 'slate'}
              w2={j.w2Id !== null}
              when={jobWhen(j, { date: true })}
              status={jobChipStatus(j, now)}
              amount={a.cents !== null ? formatUsd(a.cents) : undefined}
              est={a.est}
              onPress={() => router.push(routes.job(j.id))}
            />
          );
        },
      );
    }
    if (nothing) {
      top('nothing', 'card', () => (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="today" size={22} color={colors.inkMuted} />
            <Txt style={[font(400, 15, 22), { color: colors.inkMuted, flex: 1 }]}>{t('jobs:s02.nothingSoon')}</Txt>
          </View>
        </Card>
      ));
    }
    if (below?.invoices.length) {
      top('inv:h', 'header', () => <SectionHeader title={t('jobs:s02.invoices')} />);
      listCard(
        'inv',
        below.invoices,
        (inv) => <InvoiceRowToday key={inv.id} inv={inv} stacked={stacked} onOpen={() => openInvoice(inv)} />,
      );
    }
    if (below) setAsideBlocks();
  }

  perfMark('tJsx');
  return (
    <>
      <Screen
        bottomInset={false}
        scroll={false}
        contentStyle={styles.listBody}
        header={<TitleBar title={t('jobs:s02.title')} subtitle={todayHeading(today)} />}
        overlay={fab}
      >
        <FlashList
          data={blocks}
          keyExtractor={(b) => b.key}
          getItemType={(b) => b.kind}
          style={styles.list}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: space[6] + (model.hasPayers ? FAB_CLEARANCE : 0) }}
          renderItem={({ item }) => <View style={item.gap ? { paddingTop: item.gap } : undefined}>{item.render()}</View>}
        />
      </Screen>
      <ConfirmDialog
        visible={confirmRemove}
        title={t('jobs:s02.removeTitle')}
        body={t('jobs:s02.removeBody')}
        cancelLabel={t('common:actions.cancel')}
        confirmLabel={t('jobs:s02.sampleRemove')}
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={removeSample}
      />
    </>
  );
}

const styles = StyleSheet.create({
  listBody: { paddingTop: 0, paddingBottom: 0 },
  list: { marginHorizontal: -16 },
  inv: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  invStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  invMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  asideTop: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  legend: { gap: 6 },
  legendItem: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
