/**
 * S-04 Complete job (sheet route): Actual start / end (default Booked, +15 / +30 min), Team, Miles (last miles at this
 * Location suggested), Travel minutes, Surcharge chips (Auto / Set by you), expenses (S-04a), live result, Complete.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  billJob,
  dateOf,
  formatDayDate,
  formatTimeRange,
  MAX_JOB_MINUTES,
  minuteOfDay,
  surchargeStates,
  type JobInput,
  type SurchargeKind,
} from '@/domain';

import { db, useLive } from '@/db';
import { getRateProfile } from '@/db/repos/agencies';
import { enabledHolidaySet } from '@/db/repos/holidays';
import { getJobWithExpenses, lastMilesAt } from '@/db/repos/jobs';
import { getW2Source } from '@/db/repos/w2';
import { t } from '@/i18n';
import { routes } from '@/routes';
import { appDeps } from '@/services';
import { jobLock } from '@/services/jobs';
import { router } from '@/services/router';
import { formatMiles } from '@/domain';
import { NumberField } from '@/features/agencies/components/NumberField';
import { Button, Callout, MilesField, SheetFrame, SurchargeChip, SwitchRow, TextButton, TextField, TimeField, Txt } from '@/ui';

import { closeWithUndo, errorText } from '../actions';
import { ExpenseList, FormCard, HintLine, LiveBox, TwoCol } from '../components';
import { at, spanOf } from '../jobForm';
import { completedParts, w2Parts, type LiveParts } from '../live';
import { payerOf, shortName, toggleOverride } from '../model';

interface State {
  actualStart: number;
  actualEnd: number;
  team: boolean;
  milesTenths: number | null;
  travelMin: number | null;
  overrides: Partial<Record<SurchargeKind, 'on' | 'off'>>;
  /** Unpaid break in minutes (null = none). */
  unpaidBreakMin: number | null;
}

export function CompleteSheet({ jobId }: { jobId: number }) {
  const job = useLive(() => getJobWithExpenses(db, jobId), [jobId], ['jobs', 'expenses']);
  const lock = useLive(() => jobLock(db, jobId), [jobId], ['jobs', 'invoices']);
  const holidays = useLive(() => enabledHolidaySet(db), [], ['holidays']);
  const [initial] = useState<State | null>(() =>
    job
      ? {
          actualStart: minuteOfDay(job.actualStart ?? job.bookedStart),
          actualEnd: minuteOfDay(job.actualEnd ?? job.bookedEnd),
          team: job.team,
          milesTenths: job.milesTenths > 0 ? job.milesTenths : null,
          travelMin: job.travelMin > 0 ? job.travelMin : null,
          overrides: job.surchargeOverrides ?? {},
          unpaidBreakMin: job.unpaidBreakMin > 0 ? job.unpaidBreakMin : null,
        }
      : null,
  );
  const [s, setS] = useState<State | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (leaving) router.back();
  }, [leaving]);
  const lastMiles = useLive(() => (job?.location ? lastMilesAt(db, job.location) : null), [job?.location], ['jobs']);

  if (!job || !s) {
    return (
      <SheetFrame title={t('jobs:s04.title')}>
        <Txt>{t('jobs:errors.notFound')}</Txt>
      </SheetFrame>
    );
  }

  const payer = payerOf(db, job);
  const w2 = job.w2Id !== null;
  const wage = w2 ? (job.wageCents ?? getW2Source(db, job.w2Id!)?.wageCents ?? 0) : 0;
  let profile = job.ruleSnapshot;
  if (!profile && job.agencyId !== null) {
    try {
      profile = getRateProfile(db, job.agencyId);
    } catch {
      profile = null;
    }
  }
  const date = dateOf(job.bookedStart);
  const actualStart = at(date, s.actualStart);
  const actualEnd = at(date, s.actualEnd);
  const span = spanOf(s.actualStart, s.actualEnd);
  const timeError = s.actualStart === s.actualEnd ? t('jobs:s03.errors.endAfterStart') : span > MAX_JOB_MINUTES ? t('jobs:s03.errors.tooLong') : null;
  const breakMin = w2 ? 0 : (s.unpaidBreakMin ?? 0);
  const breakError = !timeError && breakMin > 0 && breakMin >= span ? t('jobs:s03.errors.breakTooLong') : null;
  const blocked = !!timeError || !!breakError;
  const set = (patch: Partial<State>) => {
    setS((x) => (x ? { ...x, ...patch } : x));
    setError(null);
  };

  const input: JobInput = {
    type: job.type,
    team: w2 ? false : s.team,
    bookedStart: job.bookedStart,
    bookedEnd: job.bookedEnd,
    offeredAt: job.offeredAt,
    outcome: { kind: 'completed', actualStart, actualEnd },
    milesTenths: s.milesTenths ?? 0,
    travelMinutes: s.travelMin ?? 0,
    surchargeOverrides: s.overrides,
    expenses: job.expenses.map((e) => ({ kind: e.kind, amountCents: e.amountCents, reimbursable: e.reimbursable })),
    rateOverrideCents: job.rateOverrideCents,
    flatFeeCents: job.flatFeeCents,
    unpaidBreakMinutes: breakMin,
  };
  let live: LiveParts | null = null;
  let chips: ReturnType<typeof surchargeStates> = [];
  if (!blocked) {
    try {
      if (w2) live = w2Parts(actualStart, actualEnd, wage);
      else if (profile) {
        live = completedParts(input, profile, billJob(input, profile, { holidays }));
        chips = surchargeStates(input, profile, { holidays });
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

  const complete = () => {
    if (blocked) return;
    try {
      closeWithUndo(appDeps(), jobId, {
        outcome: { kind: 'completed', actualStart, actualEnd },
        ...(w2 ? {} : { team: s.team, surchargeOverrides: s.overrides, unpaidBreakMin: breakMin }),
        milesTenths: s.milesTenths ?? 0,
        travelMin: s.travelMin ?? 0,
      });
      setLeaving(true);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const mileage = profile?.mileage;
  return (
    <SheetFrame
      title={t('jobs:s04.title')}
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
          <Button label={t('jobs:s04.complete')} icon="check" onPress={complete} disabled={!!lock || blocked} block />
        </>
      }
    >
      {lock ? (
        <Callout tone="neutral" icon="lock">
          {lock.number ? t('jobs:s06.lockedInvoice', { number: lock.number }) : t('jobs:s06.lockedPortal')}
        </Callout>
      ) : null}
      <TwoCol>
        <TimeField label={t('jobs:fields.actualStart')} value={s.actualStart} onChange={(actualStart) => set({ actualStart })} error={timeError ? ' ' : null} />
        <TimeField
          label={`${t('jobs:fields.actualEnd')}${s.actualEnd < s.actualStart ? ` ${t('jobs:fields.nextDay')}` : ''}`}
          value={s.actualEnd}
          onChange={(actualEnd) => set({ actualEnd })}
          error={timeError ? ' ' : null}
        />
      </TwoCol>
      {timeError ? (
        <Txt variant="caption" color="danger">
          {timeError}
        </Txt>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button variant="secondary" size="sm" label={t('jobs:s04.plus15')} onPress={() => set({ actualEnd: (s.actualEnd + 15) % 1440 })} />
        <Button variant="secondary" size="sm" label={t('jobs:s04.plus30')} onPress={() => set({ actualEnd: (s.actualEnd + 30) % 1440 })} />
      </View>

      {!w2 ? (
        <>
          <NumberField
            label={t('jobs:fields.unpaidBreak')}
            optional
            value={s.unpaidBreakMin}
            onChangeValue={(v) => set({ unpaidBreakMin: v && v > 0 ? v : null })}
            max={MAX_JOB_MINUTES}
            suffix={t('jobs:fields.minUnit')}
            help={(job.flatFeeCents ?? 0) > 0 ? t('jobs:fields.unpaidBreakFlat') : t('jobs:fields.unpaidBreakHelp')}
            error={breakError}
            disabled={!!lock}
          />
          <TwoCol>
            <MilesField
              label={mileage?.entry === 'one_way' ? t('jobs:fields.milesOneWay') : t('jobs:fields.miles')}
              tenths={s.milesTenths}
              onChangeTenths={(milesTenths) => set({ milesTenths })}
            />
            <FormCard>
              <SwitchRow title={t('jobs:fields.team')} value={s.team} onChange={(team) => set({ team })} />
            </FormCard>
          </TwoCol>
          {job.location && lastMiles !== null && lastMiles > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <HintLine icon="car">{t('jobs:s04.lastMiles', { location: job.location, miles: formatMiles(lastMiles) })}</HintLine>
              </View>
              {s.milesTenths !== lastMiles ? <TextButton label={t('jobs:s04.useMiles')} onPress={() => set({ milesTenths: lastMiles })} /> : null}
            </View>
          ) : null}
          {profile?.travelTime.enabled ? (
            <TextField
              label={t('jobs:fields.travelMin')}
              value={s.travelMin === null ? '' : String(s.travelMin)}
              onChangeText={(v) => {
                const n = parseInt(v.replace(/\D/g, ''), 10);
                set({ travelMin: Number.isFinite(n) ? Math.min(n, 24 * 60) : null });
              }}
              keyboardType="number-pad"
              suffix={t('jobs:fields.minUnit')}
              help={profile.travelTime.freeMinutes > 0 ? t('jobs:fields.travelFree', { minutes: profile.travelTime.freeMinutes }) : undefined}
            />
          ) : null}
          {chips.length ? (
            <View style={{ gap: 6 }}>
              <Txt variant="label">{t('jobs:s04.surcharges')}</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}>
                {chips.map((c) => (
                  <SurchargeChip
                    key={c.kind}
                    label={t(`jobs:surcharges.${c.kind}`)}
                    mode={t(c.source === 'auto' ? 'jobs:s04.modeAuto' : 'jobs:s04.modeUser', { state: c.on ? t('jobs:s04.on') : t('jobs:s04.off') })}
                    on={c.on}
                    onPress={() => set({ overrides: toggleOverride(s.overrides, c.kind, c.auto) })}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </>
      ) : null}

      <ExpenseList
        expenses={input.expenses}
        onOpen={(i) => router.push(routes.jobExpense(jobId, job.expenses[i]!.id))}
        onAdd={() => router.push(routes.jobExpense(jobId))}
        disabled={!!lock}
      />
    </SheetFrame>
  );
}
