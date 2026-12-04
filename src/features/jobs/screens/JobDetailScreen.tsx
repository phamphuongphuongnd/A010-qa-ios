/**
 * S-06 Job detail (product.md S-06, mockup 05-s-06-job-detail.html): header card, "How this was billed" (engine
 * explanation of the Rule snapshot; an estimate while Upcoming), the invoice it is on, actions, lock on a sent invoice.
 * W-2 job: hours × wage only ("estimated, before taxes").
 */
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  dateOf,
  describeProfile,
  estimateJob,
  explainJob,
  formatDayDate,
  formatDuration,
  formatLongDate,
  formatRate,
  formatShortDate,
  formatUsd,
  payW2,
  spanMinutes,
  type RateProfile,
} from '@/domain';

import { db, useLive } from '@/db';
import { getRateProfile } from '@/db/repos/agencies';
import { enabledHolidaySet } from '@/db/repos/holidays';
import { getInvoiceWithPaid } from '@/db/repos/invoices';
import { getJobWithExpenses } from '@/db/repos/jobs';
import { getW2Source } from '@/db/repos/w2';
import { t } from '@/i18n';
import { routes } from '@/routes';
import { appDeps } from '@/services';
import { invoiceStatus } from '@/services/invoicing';
import { jobLock, setJobOverrunTold, setJobPortalEntered, toJobInput } from '@/services/jobs';
import { localDateOf, localDateTimeOf } from '@/services/time';
import { router } from '@/services/router';
import { useClock } from '@/services/clock';
import { font, useTheme } from '@/theme';
import {
  AgencyName,
  BillingBreakdown,
  Button,
  Callout,
  Card,
  EmptyState,
  Icon,
  ListRow,
  NavBar,
  Screen,
  SectionHeader,
  Sheet,
  StatusChip,
  SwitchRow,
  Tag,
  TextButton,
  Txt,
  W2Chip,
  haptics,
  showSnackbar,
  type ChipStatus,
} from '@/ui';

import { explainSteps } from '../explain';
import { errorText } from '../actions';
import { jobChipStatus, overrunInfo, payerOf, portalRowVisible, shortName, shortPeriod, timeRange, toldAtText, typeLabel } from '../model';

/** Bookkeeping write (never blocked by a lock): runs it, buzzes, snackbar on a refusal. */
function bookkeeping(run: () => void, done?: () => void) {
  try {
    run();
    haptics.tick();
    done?.();
  } catch (e) {
    haptics.error();
    showSnackbar({ message: errorText(e) });
  }
}

export function JobDetailScreen({ jobId }: { jobId: number }) {
  const { colors } = useTheme();
  const now = localDateTimeOf(useClock());
  const job = useLive(() => getJobWithExpenses(db, jobId), [jobId], ['jobs', 'expenses']);
  const lock = useLive(() => jobLock(db, jobId), [jobId], ['jobs', 'invoices']);
  const invoice = useLive(() => (job?.invoiceId ? getInvoiceWithPaid(db, job.invoiceId) : null), [job?.invoiceId], ['invoices', 'payments']);
  const holidays = useLive(() => enabledHolidaySet(db), [], ['holidays']);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [outcomeOpen, setOutcomeOpen] = useState(false);

  if (!job) {
    return (
      <>
        <Stack.Screen options={{ title: t('jobs:s06.title') }} />
        <Screen header={<NavBar title={t('jobs:s06.title')} />}>
          <EmptyState icon="jobs" title={t('jobs:s06.goneTitle')} body={t('jobs:s06.goneBody')} actionLabel={t('common:actions.back')} onAction={() => router.back()} />
        </Screen>
      </>
    );
  }

  const payer = payerOf(db, job);
  const w2 = job.w2Id !== null;
  const status: ChipStatus = jobChipStatus(job, now);
  const date = dateOf(job.bookedStart);
  const actualDiffers =
    job.status === 'completed' && job.actualStart && job.actualEnd && (job.actualStart !== job.bookedStart || job.actualEnd !== job.bookedEnd);
  const upcoming = job.status === 'upcoming';
  const agencyShort = shortName(payer?.name ?? '');
  const overrun = overrunInfo(job);
  const showPortal = portalRowVisible(job, !!payer?.portal);
  const toggleOverrun = (told: boolean) => bookkeeping(() => setJobOverrunTold(appDeps(), jobId, told, told ? now : undefined));
  const togglePortal = (entered: boolean) => bookkeeping(() => setJobPortalEntered(appDeps(), jobId, entered, dateOf(now)));

  // "How this was billed" (closed) or the estimate (upcoming).
  let bill: { steps: ReturnType<typeof explainSteps>['steps']; total: string; totalLabel?: string; rulesDate?: string } | null = null;
  let profile: RateProfile | null = null;
  if (w2) {
    const wage = job.wageCents ?? (job.w2Id !== null ? (getW2Source(db, job.w2Id)?.wageCents ?? 0) : 0);
    const start = job.actualStart ?? job.bookedStart;
    const end = job.actualEnd ?? job.bookedEnd;
    const minutes = job.status === 'cancelled' || job.status === 'no_show' ? 0 : spanMinutes(start, end);
    const total = job.status === 'upcoming' ? payW2(start, end, wage) : job.totalCents;
    bill = {
      steps: [
        {
          icon: 'clock',
          text: t('jobs:s06.w2Worked', { hours: formatDuration(minutes), wage: formatRate(wage) }),
          detail: t('jobs:s06.w2Estimated'),
          value: formatUsd(total),
        },
      ],
      total: formatUsd(total),
      totalLabel: t('jobs:s06.w2Total'),
    };
  } else if (job.agencyId !== null) {
    try {
      profile = job.ruleSnapshot ?? getRateProfile(db, job.agencyId);
      const input = toJobInput(job, job.expenses);
      const billing = upcoming || !job.billing ? estimateJob(input, profile, { holidays }) : job.billing;
      const { steps, totalCents } = explainSteps(explainJob(input, profile, billing, { agencyName: agencyShort }).rows);
      const closedOn = job.closedAt ? localDateOf(new Date(job.closedAt)) : date;
      bill = {
        steps,
        total: formatUsd(totalCents),
        totalLabel: upcoming ? t('jobs:s06.estimatedTotal') : undefined,
        rulesDate: upcoming ? undefined : formatLongDate(closedOn),
      };
    } catch {
      bill = null;
    }
  }

  const invStatus = invoice ? invoiceStatus(invoice, invoice.paidCents, localDateOf(new Date())) : null;
  const invTitle = !invoice
    ? null
    : invoice.kind === 'reconciliation'
      ? t('jobs:s06.portalPeriod', { agency: agencyShort, period: shortPeriod(invoice.periodStart, invoice.periodEnd) })
      : lock?.number
        ? invoice.issuedOn
          ? t('jobs:s06.sentInvoice', { number: lock.number, date: formatShortDate(invoice.issuedOn) })
          : lock.number
        : t('jobs:s06.draftInvoice', { agency: agencyShort, period: shortPeriod(invoice.periodStart, invoice.periodEnd) });
  const openInvoice = () => {
    if (!invoice) return;
    router.push(invoice.kind === 'reconciliation' ? routes.recon(invoice.id) : routes.invoice(invoice.id));
  };

  return (
    <>
      <Stack.Screen options={{ title: t('jobs:s06.title') }} />
      <Screen
        header={
          <NavBar
            title={t('jobs:s06.title')}
            right={
              lock ? (
                <View accessible accessibilityLabel={t('jobs:s06.lockedA11y')} style={styles.lockIcon}>
                  <Icon name="lock" size={20} color={colors.inkMuted} />
                </View>
              ) : (
                <TextButton label={t('common:actions.edit')} onPress={() => router.push(routes.jobEdit(jobId))} />
              )
            }
          />
        }
      >
        {lock ? (
          <Callout tone="neutral" icon="lock">
            {lock.number ? t('jobs:s06.lockedInvoice', { number: lock.number }) : t('jobs:s06.lockedPortal')}
            {'\n'}
            {t('jobs:s06.lockedBody')}
          </Callout>
        ) : null}
        {lock ? <Button variant="secondary" size="sm" label={t('jobs:s06.openInvoice')} onPress={openInvoice} style={{ alignSelf: 'flex-start', marginTop: -12 }} /> : null}

        <Card>
          <View style={{ gap: 8 }}>
            <View style={styles.head}>
              <AgencyName name={payer?.name ?? t('jobs:s06.unknownPayer')} color={payer?.color ?? 'slate'} numberOfLines={2} style={{ flexShrink: 1 }} />
              <StatusChip status={status} />
            </View>
            <Txt style={font(600, 17, 24)}>{`${formatDayDate(date)}, ${date.slice(0, 4)}`}</Txt>
            <View style={styles.times}>
              <Txt style={[font(400, 15, 22), { color: colors.inkMuted }]}>{t('jobs:s06.booked')}</Txt>
              <Txt style={font(400, 15, 22)}>{timeRange(job.bookedStart, job.bookedEnd)}</Txt>
              {actualDiffers ? (
                <>
                  <Txt style={[font(400, 15, 22), { color: colors.inkMuted }]}>{t('jobs:s06.actual')}</Txt>
                  <Txt style={font(400, 15, 22)}>{timeRange(job.actualStart!, job.actualEnd!)}</Txt>
                </>
              ) : null}
            </View>
            <View style={styles.meta}>
              {w2 ? <W2Chip /> : <Tag label={typeLabel(job.type)} />}
              {w2 ? <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{t('jobs:s06.w2Shift')}</Txt> : null}
              {job.team && !w2 ? <Tag label={t('jobs:s06.team')} /> : null}
              {job.jobNo ? <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{`#${job.jobNo}`}</Txt> : null}
              {job.location ? <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{`· ${job.location}`}</Txt> : null}
            </View>
            {job.note ? <Txt style={[font(400, 14, 20), { color: colors.inkMuted }]}>{job.note}</Txt> : null}
          </View>
        </Card>

        {overrun ? (
          <Card>
            <View style={{ gap: 12 }}>
              {overrun.toldAt ? (
                <View style={styles.told}>
                  <Icon name="check" size={20} color={colors.inkMuted} />
                  <Txt style={[font(400, 15, 22), { flex: 1 }]}>{t('jobs:s06.overrunTold', { when: toldAtText(overrun.toldAt) })}</Txt>
                  <TextButton label={t('jobs:s06.overrunUndo')} onPress={() => toggleOverrun(false)} />
                </View>
              ) : (
                <>
                  <Txt style={font(400, 15, 22)}>{t('jobs:s06.overrunBody', { minutes: formatDuration(overrun.minutes) })}</Txt>
                  <Button variant="secondary" size="sm" label={t('jobs:s06.overrunMark')} onPress={() => toggleOverrun(true)} style={{ alignSelf: 'flex-start' }} />
                </>
              )}
            </View>
          </Card>
        ) : null}

        {bill ? (
          <View style={{ gap: 12 }}>
            <SectionHeader title={w2 ? t('jobs:s06.pay') : upcoming ? t('jobs:s06.estimate') : t('jobs:s06.howBilled')} />
            <Card>
              <BillingBreakdown
                steps={bill.steps}
                total={bill.total}
                totalLabel={bill.totalLabel}
                rulesDate={bill.rulesDate}
                onViewRules={profile && !upcoming ? () => setRulesOpen(true) : undefined}
              />
            </Card>
          </View>
        ) : null}
        {w2 ? <Callout tone="neutral" icon="info">{t('jobs:s06.w2Note')}</Callout> : null}

        {invoice && invTitle ? (
          <Card flush>
            <ListRow
              title={invTitle}
              subtitle={t('jobs:s06.onInvoice')}
              left={<Icon name="invoices" size={22} color={colors.inkMuted} />}
              right={invStatus ? <StatusChip status={invStatus} /> : undefined}
              chevron
              onPress={openInvoice}
            />
          </Card>
        ) : null}

        {showPortal ? (
          <Card flush>
            <SwitchRow
              title={t('jobs:s06.portalEntered')}
              subtitle={job.portalEnteredOn ? t('jobs:s06.portalEnteredOn', { date: formatShortDate(job.portalEnteredOn) }) : t('jobs:s06.portalNotEntered')}
              value={job.portalEnteredOn !== null}
              onChange={togglePortal}
            />
          </Card>
        ) : null}

        {!lock && upcoming ? (
          <View style={{ gap: 8 }}>
            <Button label={t('ui:job.complete')} icon="check" onPress={() => router.push(routes.jobComplete(jobId))} block />
            <View style={styles.row}>
              <View style={styles.cell}>
                <Button variant="secondary" label={t('ui:job.cancelled')} onPress={() => router.push(routes.jobOutcome(jobId, 'cancelled'))} block />
              </View>
              <View style={styles.cell}>
                <Button variant="secondary" label={t('ui:job.noShow')} onPress={() => router.push(routes.jobOutcome(jobId, 'no_show'))} block />
              </View>
            </View>
          </View>
        ) : null}
        {!lock && !upcoming && !outcomeOpen ? (
          <Button variant="secondary" label={t('jobs:s06.changeOutcome')} onPress={() => setOutcomeOpen(true)} block />
        ) : null}
        {!lock && !upcoming && outcomeOpen ? (
          <View style={{ gap: 8 }}>
            <Txt variant="label">{t('jobs:s06.changeOutcomeTo')}</Txt>
            <View style={styles.row}>
              <View style={styles.cell}>
                <Button variant="tonal" icon="check" label={t('jobs:s06.outcomeCompleted')} onPress={() => router.push(routes.jobComplete(jobId))} block />
              </View>
              <View style={styles.cell}>
                <Button variant="secondary" label={t('ui:job.cancelled')} onPress={() => router.push(routes.jobOutcome(jobId, 'cancelled'))} block />
              </View>
              <View style={styles.cell}>
                <Button variant="secondary" label={t('ui:job.noShow')} onPress={() => router.push(routes.jobOutcome(jobId, 'no_show'))} block />
              </View>
            </View>
          </View>
        ) : null}
      </Screen>

      <Sheet visible={rulesOpen} onClose={() => setRulesOpen(false)} title={t('jobs:s06.rulesTitle', { date: bill?.rulesDate ?? '' })} subtitle={payer?.name}>
        {profile ? <Txt style={font(400, 15, 22)}>{describeProfile(profile, { portal: payer?.portal })}</Txt> : null}
        <Txt variant="caption" color="inkMuted">
          {t('jobs:s06.rulesNote')}
        </Txt>
      </Sheet>

    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  times: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  told: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lockIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexGrow: 1, flexBasis: 140 },
});
