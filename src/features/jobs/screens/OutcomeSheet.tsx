/**
 * S-05 Cancelled / No-show (sheet route). Cancelled: "When were you told?" (default now) → live Notice + tier +
 * billable amount. No-show: Miles, Travel minutes, Note → live amount with mileage. Save → snackbar with Undo.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  billJob,
  billingBasis,
  dateOf,
  formatDayDate,
  formatDuration,
  formatPercent,
  formatTimeRange,
  minuteOfDay,
  sortedTiers,
  tierBand,
  type JobInput,
  type RateProfile,
} from '@/domain';

import { db, useLive } from '@/db';
import { getRateProfile } from '@/db/repos/agencies';
import { enabledHolidaySet } from '@/db/repos/holidays';
import { getJobWithExpenses } from '@/db/repos/jobs';
import { t } from '@/i18n';
import type { JobOutcome } from '@/routes';
import { appDeps } from '@/services';
import { jobLock } from '@/services/jobs';
import { localDateTimeOf } from '@/services/time';
import { router } from '@/services/router';
import { font, useTheme } from '@/theme';
import { Button, Callout, Card, DateField, MilesField, Segmented, SheetFrame, StatusChip, TextField, TimeField, Txt } from '@/ui';

import { closeWithUndo, errorText } from '../actions';
import { LiveBox, TwoCol } from '../components';
import { at, NOTE_MAX } from '../jobForm';
import { outcomeParts, type LiveParts } from '../live';
import { payerOf, shortName } from '../model';

/** "Lakeside tiers: 48 h+ free · 24–48 h 50% · under 24 h 100%". */
export function tiersSummary(profile: RateProfile, agencyShort: string): string {
  const tiers = sortedTiers(profile.cancellationTiers);
  const parts = tiers.map((tier, i) => `${tierBand(tiers, i, 'short')} ${tier.percent === 0 ? t('jobs:s05.free') : formatPercent(tier.percent)}`);
  return t('jobs:s05.tiers', { agency: agencyShort, tiers: parts.join(' · ') });
}

interface State {
  outcome: JobOutcome;
  noticeDate: string;
  noticeMinute: number;
  milesTenths: number | null;
  travelMin: number | null;
  note: string;
}

const snap5 = (m: number) => Math.floor(m / 5) * 5;

export function OutcomeSheet({ jobId, outcome }: { jobId: number; outcome: JobOutcome }) {
  const { colors } = useTheme();
  const job = useLive(() => getJobWithExpenses(db, jobId), [jobId], ['jobs', 'expenses']);
  const lock = useLive(() => jobLock(db, jobId), [jobId], ['jobs', 'invoices']);
  const holidays = useLive(() => enabledHolidaySet(db), [], ['holidays']);
  const [initial] = useState<State | null>(() => {
    if (!job) return null;
    const now = localDateTimeOf(new Date());
    const told = job.status === 'cancelled' && job.cancelNoticeAt ? job.cancelNoticeAt : now;
    return {
      outcome,
      noticeDate: dateOf(told),
      noticeMinute: job.cancelNoticeAt ? minuteOfDay(told) : snap5(minuteOfDay(told)),
      milesTenths: job.milesTenths > 0 ? job.milesTenths : null,
      travelMin: job.travelMin > 0 ? job.travelMin : null,
      note: job.note ?? '',
    };
  });
  const [s, setS] = useState<State | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (leaving) router.back();
  }, [leaving]);

  if (!job || !s) {
    return (
      <SheetFrame title={t('jobs:s05.title')}>
        <Txt>{t('jobs:errors.notFound')}</Txt>
      </SheetFrame>
    );
  }
  const set = (patch: Partial<State>) => {
    setS((x) => (x ? { ...x, ...patch } : x));
    setError(null);
  };

  const payer = payerOf(db, job);
  const agencyShort = shortName(payer?.name ?? '');
  const w2 = job.w2Id !== null;
  let profile: RateProfile | null = job.ruleSnapshot;
  if (!profile && job.agencyId !== null) {
    try {
      profile = getRateProfile(db, job.agencyId);
    } catch {
      profile = null;
    }
  }
  const date = dateOf(job.bookedStart);
  const noticeAt = at(s.noticeDate, s.noticeMinute);
  const closeOutcome = s.outcome === 'cancelled' ? ({ kind: 'cancelled', noticeAt } as const) : ({ kind: 'no_show' } as const);
  const input: JobInput = {
    type: job.type,
    team: job.team,
    bookedStart: job.bookedStart,
    bookedEnd: job.bookedEnd,
    offeredAt: job.offeredAt,
    outcome: closeOutcome,
    milesTenths: s.outcome === 'no_show' ? (s.milesTenths ?? 0) : job.milesTenths,
    travelMinutes: s.outcome === 'no_show' ? (s.travelMin ?? 0) : job.travelMin,
    surchargeOverrides: job.surchargeOverrides ?? {},
    expenses: job.expenses.map((e) => ({ kind: e.kind, amountCents: e.amountCents, reimbursable: e.reimbursable })),
    rateOverrideCents: job.rateOverrideCents,
    flatFeeCents: job.flatFeeCents,
  };

  let live: LiveParts | null = null;
  let notice: { chip: string; band: string } | null = null;
  if (w2) live = { lead: t('jobs:s05.w2'), bold: '', totalCents: 0, muted: true };
  else if (profile) {
    try {
      const billing = billJob(input, profile, { holidays });
      live = outcomeParts(input, profile, billing);
      const basis = billingBasis(input, profile);
      if (basis.notice) {
        notice = {
          chip: t('jobs:s05.notice', { notice: formatDuration(Math.max(0, basis.notice.minutes)) }),
          band: t('jobs:s05.band', {
            band: tierBand(profile.cancellationTiers, basis.notice.tierIndex, 'long'),
            percent: formatPercent(basis.percent),
          }),
        };
      }
    } catch {
      live = null;
    }
  }

  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const subtitle = [
    payer ? shortName(payer.name) : null,
    formatDayDate(date),
    t('jobs:s04.booked', { range: formatTimeRange(job.bookedStart, job.bookedEnd) }),
  ]
    .filter(Boolean)
    .join(' · ');

  const save = () => {
    try {
      closeWithUndo(
        appDeps(),
        jobId,
        {
          outcome: closeOutcome,
          ...(s.outcome === 'no_show' ? { milesTenths: s.milesTenths ?? 0, travelMin: s.travelMin ?? 0, note: s.note.trim() || null } : {}),
        },
        { notBillable: live?.muted && !w2 ? live.lead : undefined },
      );
      setLeaving(true);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const mileage = profile?.mileage;
  const milesHelp = !mileage?.enabled
    ? undefined
    : mileage.freeMiles > 0
      ? t('jobs:s05.milesHelpFree', { miles: mileage.freeMiles })
      : t('jobs:s05.milesHelp');

  return (
    <SheetFrame
      title={t('jobs:s05.title')}
      subtitle={subtitle}
      dirty={dirty && !leaving}
      footer={
        <>
          <LiveBox parts={live} />
          {error ? (
            <Txt variant="caption" color="danger" accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
          <Button label={t('common:actions.save')} onPress={save} disabled={!!lock} block />
        </>
      }
    >
      {lock ? (
        <Callout tone="neutral" icon="lock">
          {lock.number ? t('jobs:s06.lockedInvoice', { number: lock.number }) : t('jobs:s06.lockedPortal')}
        </Callout>
      ) : null}
      <Segmented
        accessibilityLabel={t('jobs:s05.title')}
        options={[
          { value: 'cancelled', label: t('jobs:s05.cancelled') },
          { value: 'no_show', label: t('jobs:s05.noShow') },
        ]}
        value={s.outcome}
        onChange={(o) => set({ outcome: o })}
      />
      {s.outcome === 'cancelled' ? (
        <>
          {!w2 ? (
            <View style={{ gap: 6 }}>
              <Txt variant="label">{t('jobs:s05.told')}</Txt>
              <TwoCol>
                <DateField label={t('jobs:fields.date')} value={s.noticeDate} onChange={(noticeDate) => set({ noticeDate })} />
                <TimeField label={t('jobs:fields.time')} value={s.noticeMinute} onChange={(noticeMinute) => set({ noticeMinute })} />
              </TwoCol>
            </View>
          ) : null}
          {notice && profile ? (
            <Card>
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <StatusChip status={live?.muted ? 'cancelled_unbilled' : 'cancelled_billable'} label={notice.chip} />
                  <Txt style={[font(400, 14, 20), { color: colors.inkMuted, flexShrink: 1 }]}>{notice.band}</Txt>
                </View>
                <Txt style={[font(400, 13, 18), { color: colors.inkMuted }]}>{tiersSummary(profile, agencyShort)}</Txt>
              </View>
            </Card>
          ) : null}
        </>
      ) : (
        <>
          {!w2 ? (
            <MilesField
              label={mileage?.entry === 'one_way' ? t('jobs:fields.milesOneWay') : t('jobs:fields.miles')}
              tenths={s.milesTenths}
              onChangeTenths={(milesTenths) => set({ milesTenths })}
              help={milesHelp}
            />
          ) : null}
          {!w2 && profile?.travelTime.enabled ? (
            <TextField
              label={t('jobs:fields.travelMin')}
              value={s.travelMin === null ? '' : String(s.travelMin)}
              onChangeText={(v) => {
                const n = parseInt(v.replace(/\D/g, ''), 10);
                set({ travelMin: Number.isFinite(n) ? Math.min(n, 24 * 60) : null });
              }}
              keyboardType="number-pad"
              suffix={t('jobs:fields.minUnit')}
            />
          ) : null}
          <TextField
            label={t('jobs:fields.note')}
            optional
            value={s.note}
            onChangeText={(note) => set({ note })}
            maxLength={NOTE_MAX}
            placeholder={t('jobs:s05.notePlaceholder')}
            privacy
          />
        </>
      )}
    </SheetFrame>
  );
}
