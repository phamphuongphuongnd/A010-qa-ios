/**
 * S-02 Today (tab 1, product.md S-02, mockup 02-s-02-today.html): reminder cards (backup, sample data), Needs closing
 * with quick Complete / Cancelled / No-show, Today, Next 7 days, invoices to act on, Set-aside · last 30 days, + Job.
 */
import { useDeferredValue, useEffect, useState } from 'react';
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
  ConfirmDialog,
  CountBadge,
  EmptyState,
  Fab,
  Footnote,
  Icon,
  JobCard,
  JobRow,
  ListGroup,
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
import { todayRest, todayTop, type TodayInvoice } from './today';

const FAB_CLEARANCE = 80;
const FIRST_CARDS = 3;

/** "Wednesday, Dec 2". */
export function todayHeading(date: string): string {
  return `${WEEKDAY_NAMES[dayOfWeek(date)]}, ${formatShortDate(date)}`;
}

function InvoiceRowToday({ inv, stacked, onOpen }: { inv: TodayInvoice; stacked: boolean; onOpen: () => void }) {
  const { colors } = useTheme();
  const overdue = inv.status === 'overdue';
  const note = overdue
    ? t('jobs:s02.overdueNote', { ref: inv.number ?? shortPeriod(inv.periodStart, inv.periodEnd), count: inv.daysOverdue })
    : shortPeriod(inv.periodStart, inv.periodEnd);
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={[inv.agencyName, t(`ui:status.${inv.status}`), note, formatUsd(inv.amountCents)].join(', ')}
      style={({ pressed }) => [styles.inv, stacked && styles.invStacked, pressed && { backgroundColor: colors.surfaceSunken }]}
    >
      <View style={stacked ? { alignSelf: 'stretch', gap: 6 } : { flex: 1, minWidth: 0, gap: 6 }}>
        <AgencyName name={inv.agencyName} color={inv.agencyColor} />
        <View style={styles.invMeta}>
          <StatusChip status={inv.status} />
          <Txt style={[font(overdue ? 600 : 400, 14, 20), { color: overdue ? colors.statusAlertFg : colors.inkMuted, flexShrink: 1 }]}>{note}</Txt>
        </View>
      </View>
      <View style={{ alignItems: stacked ? 'flex-start' : 'flex-end', gap: 6 }}>
        <Amount value={formatUsd(inv.amountCents)} tone={overdue ? 'alert' : undefined} />
        {!overdue ? <Button variant="tonal" size="sm" label={t('jobs:s02.review')} onPress={onOpen} /> : null}
      </View>
    </Pressable>
  );
}

export function TodayScreen() {
  const { colors } = useTheme();
  // perf3: once here, not one window-size subscription per invoice row.
  const stacked = amountRowStacked(useWindowDimensions().fontScale);
  const clock = useClock();
  const now = localDateTimeOf(clock);
  const today = dateOf(now);
  useSnackbarOffset(FAB_CLEARANCE);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // perf2 (cold start): the first frame is the header, reminders, Needs closing and Today; Next 7 days, Invoices and
  // Set aside follow right after (rendered in the background, interruptible by a tap).
  const rest = useDeferredValue(true, false);
  // The first frame draws at most FIRST_CARDS job cards (Needs closing, then Today) — one A13 screen; each card took
  // ~45 ms to render + mount there. The others come with the rest.
  const cardsLeft = rest ? Infinity : FIRST_CARDS;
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
  const below = useLive(() => (rest ? todayRest(db, now) : null), [now, rest], ['agencies', 'invoices', 'payments', 'settings', 'invoice_lines']);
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

  const setAsideSection = aside ? (
    <View style={styles.section}>
      <SectionHeader title={t('jobs:s02.setAside')} />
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
    </View>
  ) : (
    <View style={styles.section}>
      <SectionHeader title={t('jobs:s02.setAsideShort')} />
      <Pressable onPress={() => router.push(routes.setAside())} accessibilityRole="button">
        <Banner icon="percent" title={t('jobs:s02.setAsidePrompt')} detail={t('jobs:s02.setAsidePromptBody')} />
      </Pressable>
    </View>
  );

  const reminders = (
    <>
      {model.backupDays !== null ? (
        <Banner
          icon="cloud"
          title={t('jobs:s02.backupTitle')}
          detail={model.neverBackedUp ? t('jobs:s02.backupNever') : t('jobs:s02.backupDays', { count: model.backupDays })}
          actionLabel={t('jobs:s02.backupAction')}
          onAction={() => router.push(routes.backup())}
        />
      ) : null}
      {model.sampleLoaded ? (
        <Banner
          tone="warn"
          icon="info"
          title={t('jobs:s02.sampleTitle')}
          detail={t('jobs:s02.sampleBody')}
          actionLabel={t('jobs:s02.sampleRemove')}
          onAction={() => setConfirmRemove(true)}
        />
      ) : null}
    </>
  );

  let body;
  if (!model.hasPayers) {
    body = (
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
    );
  } else if (!model.hasJobs) {
    body = (
      <>
        {reminders}
        <Card>
          <EmptyState icon="jobs" title={t('jobs:s02.noJobsTitle')} body={t('jobs:s02.noJobsBody')} />
        </Card>
        {/* Set aside needs the rest's reads (perf3): it follows the first frame, never the wrong card first. */}
        {below ? setAsideSection : null}
      </>
    );
  } else {
    const nothing = model.needsClosing.length === 0 && model.today.length === 0 && model.next.length === 0;
    body = (
      <>
        {reminders}
        {model.needsClosing.length ? (
          <View style={styles.section}>
            <SectionHeader title={t('jobs:s02.needsClosing')} count={<CountBadge count={model.needsClosing.length} />} />
            <View style={{ gap: 12 }}>{model.needsClosing.slice(0, cardsLeft).map((j) => card(j, { actions: true, date: true }))}</View>
          </View>
        ) : null}
        {model.today.length && cardsLeft > model.needsClosing.length ? (
          <View style={styles.section}>
            <SectionHeader title={t('jobs:s02.today')} />
            <View style={{ gap: 12 }}>
              {model.today.slice(0, cardsLeft - model.needsClosing.length).map((j) => card(j, { actions: false, date: dateOf(j.bookedStart) !== today }))}
            </View>
          </View>
        ) : null}
        {rest && model.next.length ? (
          <View style={styles.section}>
            <SectionHeader title={t('jobs:s02.next7')} actionLabel={t('jobs:s02.seeAll')} onAction={() => router.navigate(routes.jobs({ segment: 'upcoming' }))} />
            <Card flush>
              <ListGroup>
                {model.next.map((j) => {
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
                })}
              </ListGroup>
            </Card>
          </View>
        ) : null}
        {nothing ? (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="today" size={22} color={colors.inkMuted} />
              <Txt style={[font(400, 15, 22), { color: colors.inkMuted, flex: 1 }]}>{t('jobs:s02.nothingSoon')}</Txt>
            </View>
          </Card>
        ) : null}
        {below?.invoices.length ? (
          <View style={styles.section}>
            <SectionHeader title={t('jobs:s02.invoices')} />
            <Card flush>
              <ListGroup>
                {below.invoices.map((inv) => (
                  <InvoiceRowToday key={inv.id} inv={inv} stacked={stacked} onOpen={() => openInvoice(inv)} />
                ))}
              </ListGroup>
            </Card>
          </View>
        ) : null}
        {below ? setAsideSection : null}
      </>
    );
  }

  perfMark('tJsx');
  return (
    <>
      <Screen
        bottomInset={false}
        bottomSpace={model.hasPayers ? FAB_CLEARANCE : 0}
        header={<TitleBar title={t('jobs:s02.title')} subtitle={todayHeading(today)} />}
        overlay={fab}
      >
        {body}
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
  section: { gap: 12 },
  inv: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  invStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  invMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  asideTop: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  legend: { gap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
