/**
 * S-03 Job form — new (Upcoming / Already done), edit, duplicate (product.md S-03, mockup 03-s-03-job-form.html).
 * Live estimate above Save; duplicate job # warning; "Discard changes?" when leaving with edits.
 */
import { Stack } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, ScrollView, View } from 'react-native';

import {
  ASSIGNMENT_TYPES,
  billJob,
  dateOf,
  formatRate,
  formatShortDate,
  MAX_JOB_MINUTES,
  minuteOfDay,
  type ExpenseInput,
  type ExpenseKind,
  type JobInput,
  type RateProfile,
} from '@/domain';

import { db, useLive } from '@/db';
import { getRateProfile, listAgencies } from '@/db/repos/agencies';
import { enabledHolidaySet } from '@/db/repos/holidays';
import { findJobByNumber, getJob, getJobWithExpenses } from '@/db/repos/jobs';
import { getSettings, updateSettings } from '@/db/repos/settings';
import { listW2Sources } from '@/db/repos/w2';
import { NumberField } from '@/features/agencies/components/NumberField';
import { t } from '@/i18n';
import { routes } from '@/routes';
import { appDeps } from '@/services';
import { createJobSeries } from '@/services/jobSeries';
import { createJob, jobLock, updateJob } from '@/services/jobs';
import { localDateTimeOf } from '@/services/time';
import { router } from '@/services/router';
import { useTheme } from '@/theme';
import {
  AgencyDot,
  B,
  Button,
  ButtonBar,
  Callout,
  ChoiceChips,
  DateField,
  haptics,
  MilesField,
  Screen,
  Segmented,
  SelectField,
  Sheet,
  showSnackbar,
  SwitchRow,
  TextButton,
  TextField,
  TimeField,
  Txt,
  useDiscardGuard,
} from '@/ui';

import { createDoneWithUndo, deleteWithUndo, errorText, outcomeOf } from '../actions';
import {
  ExpenseFields,
  ExpenseList,
  expenseDraft,
  expenseInput,
  FormBar,
  FormCard,
  LiveBox,
  PayerSheet,
  payerOptions,
  PressableText,
  TwoCol,
  type ExpenseDraft,
} from '../components';
import {
  actualOutcome,
  at,
  draftFromJob,
  duplicateDraft,
  endsNextDay,
  firstError,
  hasErrors,
  isDirty,
  isW2,
  LOCATION_MAX,
  newDraft,
  NOTE_MAX,
  payerKey,
  switchMode,
  toFields,
  validateDraft,
  type FieldKey,
  type JobDraft,
} from '../jobForm';
import { completedParts, estimateParts, outcomeParts, w2Parts, type LiveParts } from '../live';
import { shortName } from '../model';
import { SpecialTermsCard } from '../SpecialTerms';
import { RepeatSection, seriesOf, type RepeatState } from '../series/RepeatSection';

export interface JobFormProps {
  /** Edit this job. */
  jobId?: number | null;
  /** Duplicate of this job. */
  from?: number | null;
  /** Preselected agency (from an invoice). */
  agencyId?: number | null;
  /** Open on "Already done". */
  done?: boolean;
}

function safeProfile(agencyId: number | null): RateProfile | null {
  if (agencyId === null) return null;
  try {
    return getRateProfile(db, agencyId);
  } catch {
    return null;
  }
}

export function JobFormScreen({ jobId = null, from = null, agencyId: presetAgency = null, done = false }: JobFormProps) {
  const { space } = useTheme();
  const editing = jobId !== null;
  const job = useLive(() => (jobId !== null ? getJobWithExpenses(db, jobId) : null), [jobId], ['jobs', 'expenses']);
  const lock = useLive(() => (jobId !== null ? jobLock(db, jobId) : null), [jobId], ['jobs', 'invoices']);
  const agencies = useLive(() => listAgencies(db), [], ['agencies']);
  const w2s = useLive(() => listW2Sources(db), [], ['w2_sources']);
  const holidays = useLive(() => enabledHolidaySet(db), [], ['holidays']);

  const [initial] = useState<JobDraft | null>(() => {
    const now = localDateTimeOf(new Date());
    if (jobId !== null) return job ? draftFromJob(job, job.expenses) : null;
    if (from !== null) {
      const src = getJob(db, from);
      if (src) return duplicateDraft(src, { now });
    }
    const last = getSettings(db).lastPayer;
    const lastValid =
      last && 'agencyId' in last ? agencies.some((a) => a.id === last.agencyId) : last && 'w2Id' in last ? w2s.some((w) => w.id === last.w2Id) : false;
    const fallback = agencies[0] ? { agencyId: agencies[0].id } : w2s[0] ? { w2Id: w2s[0].id } : null;
    return newDraft({ now, mode: done ? 'done' : 'upcoming', lastPayer: lastValid ? last : fallback, agencyId: presetAgency });
  });
  const [draft, setDraft] = useState<JobDraft | null>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [offeredTouched, setOfferedTouched] = useState(editing || from !== null);
  const [payerOpen, setPayerOpen] = useState(false);
  const [dupAck, setDupAck] = useState(false);
  const [dupShown, setDupShown] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [expenseEdit, setExpenseEdit] = useState<{ index: number | null; draft: ExpenseDraft; start: ExpenseDraft } | null>(null);
  const [expenseErr, setExpenseErr] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  const [repeat, setRepeat] = useState<RepeatState | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const ys = useRef<Partial<Record<FieldKey, number>>>({});

  const dirty = !!draft && !!initial && isDirty(draft, initial);
  const guard = useDiscardGuard(dirty && !leaving);
  useEffect(() => {
    if (leaving) leaving();
  }, [leaving]);

  // Duplicate job #: same agency + number already logged (hook before any early return).
  const dupAgency = draft?.payer && 'agencyId' in draft.payer ? draft.payer.agencyId : null;
  const jobNo = draft?.jobNo.trim() ?? '';
  const dup = useLive(
    () => (dupAgency !== null && jobNo ? findJobByNumber(db, dupAgency, jobNo, jobId ?? undefined) : null),
    [dupAgency, jobNo, jobId],
    ['jobs'],
  );

  if (!draft || (editing && !job)) {
    return (
      <>
        <Stack.Screen options={{ title: t('jobs:s03.editTitle') }} />
        <Screen header={<FormBar title={t('jobs:s03.editTitle')} icon="chev-l" onClose={() => router.back()} />}>
          <Txt>{t('jobs:errors.notFound')}</Txt>
        </Screen>
      </>
    );
  }

  const today = dateOf(localDateTimeOf(new Date()));
  const payerIsW2 = isW2(draft.payer);
  const agencyId = draft.payer && 'agencyId' in draft.payer ? draft.payer.agencyId : null;
  const agency = agencyId !== null ? (agencies.find((a) => a.id === agencyId) ?? null) : null;
  const w2 = payerIsW2 ? (w2s.find((w) => w.id === (draft.payer as { w2Id: number }).w2Id) ?? null) : null;
  const sameAgency = editing && job && job.agencyId === agencyId;
  const profile = sameAgency && job?.ruleSnapshot ? job.ruleSnapshot : safeProfile(agencyId);
  const status = job?.status ?? 'upcoming';
  const showActual = editing ? status === 'completed' : draft.mode === 'done';
  const showTravel = editing ? status === 'completed' || status === 'no_show' : draft.mode === 'done';
  const showExpenses = editing ? status !== 'upcoming' : draft.mode === 'done';
  const options = payerOptions(agencies, w2s);
  const payerName = agency?.name ?? w2?.name ?? null;
  const agencyShort = shortName(payerName ?? '');

  const errors = validateDraft(draft, { today, showActual });
  const visibleErrors = showErrors ? errors : {};
  const errText = (k: FieldKey) => (visibleErrors[k] ? t(`jobs:s03.errors.${visibleErrors[k]}` as 'jobs:s03.errors.payer') : null);

  const set = (patch: Partial<JobDraft>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setSaveError(null);
  };


  // Live result.
  let live: LiveParts | null = null;
  const timesOk = !errors.times && !errors.actual && !errors.break;
  if (timesOk) {
    try {
      const fields = toFields(draft, { showTravel });
      const expenses = showExpenses ? draft.expenses : [];
      if (payerIsW2 && w2) {
        const span = showActual ? actualOutcome(draft) : null;
        const start = span && span.kind === 'completed' ? span.actualStart : fields.bookedStart;
        const end = span && span.kind === 'completed' ? span.actualEnd : fields.bookedEnd;
        const wage = editing && job?.wageCents != null && job.w2Id === w2.id ? job.wageCents : w2.wageCents;
        live = status === 'cancelled' || status === 'no_show' ? null : w2Parts(start, end, wage);
      } else if (profile) {
        const outcome = showActual ? actualOutcome(draft) : editing && job && status !== 'upcoming' ? outcomeOf(job) : null;
        const input: JobInput = {
          type: fields.type,
          team: fields.team ?? false,
          bookedStart: fields.bookedStart,
          bookedEnd: fields.bookedEnd,
          offeredAt: fields.offeredAt ?? null,
          outcome: outcome ?? { kind: 'completed', actualStart: fields.bookedStart, actualEnd: fields.bookedEnd },
          milesTenths: fields.milesTenths ?? job?.milesTenths ?? 0,
          travelMinutes: fields.travelMin ?? job?.travelMin ?? 0,
          surchargeOverrides: fields.surchargeOverrides ?? {},
          expenses,
          rateOverrideCents: fields.rateOverrideCents ?? null,
          flatFeeCents: fields.flatFeeCents ?? null,
          // The break comes off Actual time only; an Upcoming estimate bills the booked time.
          unpaidBreakMinutes: showActual ? (fields.unpaidBreakMin ?? 0) : 0,
        };
        const billing = billJob(input, profile, { holidays });
        live = !outcome ? estimateParts(billing) : outcome.kind === 'completed' ? completedParts(input, profile, billing) : outcomeParts(input, profile, billing);
      }
    } catch {
      live = null;
    }
  }

  const leave = (fn: () => void) => setLeaving(() => fn);

  const scrollTo = (k: FieldKey | 'top') => {
    const y = k === 'top' ? 0 : (ys.current[k] ?? 0);
    scroll.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
  };

  const save = (force = false) => {
    if (hasErrors(errors)) {
      setShowErrors(true);
      const first = firstError(errors);
      if (first) {
        scrollTo(first);
        haptics.error();
        AccessibilityInfo.announceForAccessibility(t(`jobs:s03.errors.${errors[first]}` as 'jobs:s03.errors.payer'));
      }
      return;
    }
    if (dup && !force && !dupAck) {
      setDupShown(true);
      scrollTo('top');
      haptics.error();
      AccessibilityInfo.announceForAccessibility(t('jobs:s03.dupTitle', { number: jobNo, date: formatShortDate(dateOf(dup.bookedStart)) }));
      return;
    }
    const deps = appDeps();
    const fields = toFields(draft, { showTravel });
    try {
      if (!editing) {
        if (draft.mode === 'done') createDoneWithUndo(deps, fields, { expenses: draft.expenses, outcome: actualOutcome(draft) });
        else if (repeat && !payerIsW2) {
          const series = seriesOf(repeat, draft.date, holidays);
          if (series.error) {
            setSaveError(t(`jobs:repeat.errors.${series.error}`));
            haptics.error();
            return;
          }
          showSnackbar({ message: t('jobs:repeat.snack', { count: createJobSeries(deps, fields, series.dates).length }) });
        } else {
          const { jobId: id } = createJob(deps, fields);
          showSnackbar({
            message: t('jobs:snack.created', { date: formatShortDate(draft.date) }),
            actions: [{ label: t('ui:snackbar.view'), onPress: () => router.push(routes.job(id)) }],
          });
        }
        if (draft.payer) updateSettings(db, { lastPayer: draft.payer });
      } else if (jobId !== null) {
        updateJob(deps, jobId, {
          ...fields,
          ...(showExpenses ? { expenses: draft.expenses } : {}),
          ...(showActual ? { outcome: actualOutcome(draft) } : {}),
        });
        showSnackbar({ message: t('jobs:snack.updated') });
      }
      leave(() => router.back());
    } catch (e) {
      setSaveError(errorText(e));
      haptics.error();
    }
  };

  const onDelete = () => {
    if (jobId === null) return;
    try {
      deleteWithUndo(appDeps(), jobId);
      leave(() => router.dismissAll());
    } catch (e) {
      setSaveError(errorText(e));
    }
  };

  const reimburseDefault = (k: ExpenseKind) => !!profile?.reimburseParkingTollsByDefault && (k === 'parking' || k === 'tolls');
  const openExpense = (index: number | null) => {
    const d = expenseDraft(index === null ? null : (draft.expenses[index] ?? null), reimburseDefault);
    setExpenseErr(null);
    setExpenseEdit({ index, draft: d, start: d });
  };
  const commitExpense = () => {
    if (!expenseEdit) return;
    if (!expenseEdit.draft.amountCents) {
      setExpenseErr(t('jobs:s04a.amountRequired'));
      return;
    }
    const e: ExpenseInput = expenseInput(expenseEdit.draft);
    const list = [...draft.expenses];
    if (expenseEdit.index === null) list.push(e);
    else list[expenseEdit.index] = e;
    set({ expenses: list });
    setExpenseEdit(null);
  };
  const removeExpense = () => {
    if (!expenseEdit || expenseEdit.index === null) return;
    set({ expenses: draft.expenses.filter((_, i) => i !== expenseEdit.index) });
    setExpenseEdit(null);
  };

  const title = editing ? t('jobs:s03.editTitle') : from !== null ? t('jobs:s03.duplicateTitle') : t('jobs:s03.newTitle');
  const miles = profile?.mileage;
  const milesHelp = !miles
    ? undefined
    : !miles.enabled
      ? t('jobs:fields.milesNotPaid', { agency: agencyShort })
      : miles.freeMiles > 0
        ? t('jobs:fields.milesFree', { miles: miles.freeMiles, agency: agencyShort })
        : undefined;
  const offeredDate = draft.offeredAt ? dateOf(draft.offeredAt) : null;
  const offeredMinute = draft.offeredAt ? minuteOfDay(draft.offeredAt) : null;
  const setOffered = (date: string | null, minute: number | null) => {
    setOfferedTouched(true);
    if (!date && minute === null) set({ offeredAt: null });
    else set({ offeredAt: at(date ?? today, minute ?? minuteOfDay(localDateTimeOf(new Date()))) });
  };
  const locked = !!lock;

  return (
    <>
      <Stack.Screen options={{ title }} />
      <Screen
        scrollRef={scroll}
        header={<FormBar title={title} icon={editing ? 'chev-l' : 'x'} onClose={() => router.back()} />}
        footer={
          <ButtonBar>
            {!payerIsW2 || status === 'completed' || status === 'upcoming' ? <LiveBox parts={live} /> : null}
            {saveError ? (
              <Txt variant="caption" color="danger" accessibilityLiveRegion="polite">
                {saveError}
              </Txt>
            ) : null}
            <Button
              label={!editing && draft.mode === 'done' ? t('jobs:s03.saveDone') : t('common:actions.save')}
              onPress={() => save()}
              disabled={locked}
              block
            />
          </ButtonBar>
        }
      >
        {locked && lock ? (
          <Callout tone="neutral" icon="lock">
            {lock.number ? t('jobs:s06.lockedInvoice', { number: lock.number }) : t('jobs:s06.lockedPortal')}
          </Callout>
        ) : null}
        {dup && (dupShown || !dupAck) && jobNo ? (
          <Callout tone="warn" icon="alert">
            <B>{t('jobs:s03.dupTitle', { number: jobNo, date: formatShortDate(dateOf(dup.bookedStart)) })}</B>
            {'\n'}
            {t('jobs:s03.dupBody')}
          </Callout>
        ) : null}
        {dup && dupShown && !dupAck ? (
          <PressableText
            label={t('jobs:s03.saveAnyway')}
            onPress={() => {
              setDupAck(true);
              save(true);
            }}
          />
        ) : null}

        {!editing ? (
          <Segmented
            accessibilityLabel={t('jobs:s03.modeA11y')}
            options={[
              { value: 'upcoming', label: t('jobs:s03.upcoming') },
              { value: 'done', label: t('jobs:s03.alreadyDone') },
            ]}
            value={draft.mode}
            onChange={(mode) => setDraft((d) => (d ? switchMode(d, mode, { now: localDateTimeOf(new Date()), offeredTouched }) : d))}
          />
        ) : null}

        <View onLayout={(e) => {
            ys.current.payer = e.nativeEvent.layout.y;
          }}>
          <SelectField
            label={t('jobs:s03.payer')}
            value={payerName}
            placeholder={t('jobs:s03.payerPlaceholder')}
            left={agency || w2 ? <AgencyDot color={(agency ?? w2)!.color} /> : undefined}
            onPress={() => setPayerOpen(true)}
            error={errText('payer')}
            disabled={locked}
          />
        </View>

        <TextField
          label={t('jobs:fields.jobNo')}
          optional
          value={draft.jobNo}
          onChangeText={(jobNo) => {
            set({ jobNo });
            setDupAck(false);
            setDupShown(false);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={40}
          placeholder={t('jobs:fields.jobNoPlaceholder')}
          disabled={locked}
        />

        {!payerIsW2 ? (
          <View style={{ gap: 6 }}>
            <Txt variant="label">{t('jobs:fields.type')}</Txt>
            <ChoiceChips
              accessibilityLabel={t('jobs:fields.type')}
              options={ASSIGNMENT_TYPES.map((v) => ({ value: v, label: t(`jobs:types.${v}`) }))}
              value={draft.type}
              onChange={(type) => set({ type })}
            />
          </View>
        ) : null}

        <View onLayout={(e) => {
            ys.current.date = e.nativeEvent.layout.y;
          }}>
          <DateField label={t('jobs:fields.date')} value={draft.date} onChange={(date) => set({ date })} error={errText('date')} disabled={locked} />
        </View>

        <View onLayout={(e) => {
            ys.current.times = e.nativeEvent.layout.y;
          }} style={{ gap: space[2] }}>
          <TwoCol>
            <TimeField
              label={showActual ? t('jobs:fields.bookedStart') : t('jobs:fields.start')}
              value={draft.start}
              onChange={(start) => set({ start })}
              error={visibleErrors.times ? ' ' : null}
              disabled={locked}
            />
            <TimeField
              label={`${showActual ? t('jobs:fields.bookedEnd') : t('jobs:fields.end')}${endsNextDay(draft.start, draft.end) ? ` ${t('jobs:fields.nextDay')}` : ''}`}
              value={draft.end}
              onChange={(end) => set({ end })}
              error={visibleErrors.times ? ' ' : null}
              disabled={locked}
            />
          </TwoCol>
          {errText('times') ? (
            <Txt variant="caption" color="danger">
              {errText('times')}
            </Txt>
          ) : null}
        </View>

        {showActual ? (
          <View onLayout={(e) => {
            ys.current.actual = e.nativeEvent.layout.y;
          }} style={{ gap: space[2] }}>
            <TwoCol>
              <TimeField
                label={t('jobs:fields.actualStart')}
                value={draft.actualStart}
                onChange={(actualStart) => set({ actualStart })}
                error={visibleErrors.actual ? ' ' : null}
                disabled={locked}
              />
              <TimeField
                label={`${t('jobs:fields.actualEnd')}${endsNextDay(draft.actualStart, draft.actualEnd) ? ` ${t('jobs:fields.nextDay')}` : ''}`}
                value={draft.actualEnd}
                onChange={(actualEnd) => set({ actualEnd })}
                error={visibleErrors.actual ? ' ' : null}
                disabled={locked}
              />
            </TwoCol>
            {errText('actual') ? (
              <Txt variant="caption" color="danger">
                {errText('actual')}
              </Txt>
            ) : null}
          </View>
        ) : null}

        {showActual && !payerIsW2 ? (
          <View
            onLayout={(e) => {
              ys.current.break = e.nativeEvent.layout.y;
            }}
          >
            <NumberField
              label={t('jobs:fields.unpaidBreak')}
              optional
              value={draft.unpaidBreakMin}
              onChangeValue={(v) => set({ unpaidBreakMin: v && v > 0 ? v : null })}
              max={MAX_JOB_MINUTES}
              suffix={t('jobs:fields.minUnit')}
              help={(draft.flatFeeCents ?? 0) > 0 ? t('jobs:fields.unpaidBreakFlat') : t('jobs:fields.unpaidBreakHelp')}
              error={errText('break')}
              disabled={locked}
            />
          </View>
        ) : null}

        {!payerIsW2 ? (
          <FormCard>
            <SwitchRow
              title={t('jobs:fields.team')}
              subtitle={
                profile?.teamRateCents != null ? t('jobs:fields.teamRate', { agency: agencyShort, rate: formatRate(profile.teamRateCents) }) : undefined
              }
              value={draft.team}
              onChange={(team) => set({ team })}
              disabled={locked}
            />
          </FormCard>
        ) : null}

        {!payerIsW2 ? (
          <SpecialTermsCard
            rateOverrideCents={draft.rateOverrideCents}
            flatFeeCents={draft.flatFeeCents}
            onChange={set}
            agencyShort={agencyShort}
            disabled={locked}
          />
        ) : null}

        {!payerIsW2 ? (
          <View style={{ gap: space[1] }}>
            <TwoCol>
              <DateField
                label={t('jobs:fields.offeredAt')}
                optional
                value={offeredDate}
                placeholder={t('jobs:fields.notSet')}
                onChange={(d) => setOffered(d, offeredMinute)}
                disabled={locked}
              />
              <TimeField
                label={t('jobs:fields.offeredTime')}
                value={offeredMinute}
                placeholder={t('jobs:fields.notSet')}
                onChange={(m) => setOffered(offeredDate, m)}
                disabled={locked}
              />
            </TwoCol>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Txt variant="caption" color="inkMuted" style={{ flex: 1 }}>
                {t('jobs:fields.offeredHelp')}
              </Txt>
              {draft.offeredAt && !locked ? <TextButton label={t('jobs:fields.clear')} tone="muted" onPress={() => setOffered(null, null)} /> : null}
            </View>
          </View>
        ) : null}

        {showTravel ? (
          <MilesField
            label={miles?.entry === 'one_way' ? t('jobs:fields.milesOneWay') : t('jobs:fields.miles')}
            tenths={draft.milesTenths}
            onChangeTenths={(milesTenths) => set({ milesTenths })}
            help={milesHelp}
            disabled={locked}
          />
        ) : null}
        {showTravel && profile?.travelTime.enabled ? (
          <TextField
            label={t('jobs:fields.travelMin')}
            value={draft.travelMin === null ? '' : String(draft.travelMin)}
            onChangeText={(s) => {
              const n = parseInt(s.replace(/\D/g, ''), 10);
              set({ travelMin: Number.isFinite(n) ? Math.min(n, 24 * 60) : null });
            }}
            keyboardType="number-pad"
            suffix={t('jobs:fields.minUnit')}
            help={profile.travelTime.freeMinutes > 0 ? t('jobs:fields.travelFree', { minutes: profile.travelTime.freeMinutes }) : undefined}
            disabled={locked}
          />
        ) : null}

        {showExpenses ? <ExpenseList expenses={draft.expenses} onOpen={(i) => openExpense(i)} onAdd={() => openExpense(null)} disabled={locked} /> : null}

        <TextField
          label={t('jobs:fields.location')}
          optional
          value={draft.location}
          onChangeText={(location) => set({ location })}
          maxLength={LOCATION_MAX}
          placeholder={t('jobs:fields.locationPlaceholder')}
          leadingIcon="pin"
          disabled={locked}
        />
        <TextField
          label={t('jobs:fields.note')}
          optional
          value={draft.note}
          onChangeText={(note) => set({ note })}
          maxLength={NOTE_MAX}
          showCount
          multiline
          placeholder={t('jobs:fields.notePlaceholder')}
          privacy
          disabled={locked}
        />

        {!editing && !payerIsW2 && draft.mode === 'upcoming' ? <RepeatSection date={draft.date} holidays={holidays} value={repeat} onChange={setRepeat} /> : null}

        {editing && jobId !== null ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <View style={{ flexGrow: 1, flexBasis: 140 }}>
              <Button variant="secondary" icon="copy" label={t('jobs:s03.duplicate')} onPress={() => router.push(routes.jobDuplicate(jobId))} block />
            </View>
            {!locked ? (
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Button variant="dangerGhost" icon="trash" label={t('jobs:s03.delete')} onPress={onDelete} block />
              </View>
            ) : null}
          </View>
        ) : null}
      </Screen>

      <PayerSheet
        visible={payerOpen}
        options={options}
        selected={payerKey(draft.payer)}
        onClose={() => setPayerOpen(false)}
        onSelect={(o) => {
          set({ payer: o.kind === 'agency' ? { agencyId: o.id } : { w2Id: o.id }, ...(o.kind === 'w2' ? { team: false } : {}) });
          setDupAck(false);
          setPayerOpen(false);
        }}
        onAddAgency={() => {
          setPayerOpen(false);
          router.push(routes.agencyNew());
        }}
      />

      <Sheet
        visible={!!expenseEdit}
        onClose={() => setExpenseEdit(null)}
        dirty={!!expenseEdit && JSON.stringify(expenseEdit.draft) !== JSON.stringify(expenseEdit.start)}
        title={expenseEdit?.index === null ? t('jobs:s04a.addTitle') : t('jobs:s04a.editTitle')}
        subtitle={payerName ? `${agencyShort} · ${formatShortDate(draft.date)}` : undefined}
        footer={
          <View style={{ gap: 8 }}>
            <Button label={expenseEdit?.index === null ? t('jobs:s04a.add') : t('common:actions.save')} onPress={commitExpense} block />
            {expenseEdit && expenseEdit.index !== null ? <Button variant="dangerGhost" label={t('jobs:s04a.remove')} onPress={removeExpense} block /> : null}
          </View>
        }
      >
        {expenseEdit ? (
          <ExpenseFields
            draft={expenseEdit.draft}
            onChange={(d) => {
              setExpenseErr(null);
              setExpenseEdit((x) => (x ? { ...x, draft: d } : x));
            }}
            agencyShort={agencyShort}
            w2={payerIsW2}
            reimburseDefault={reimburseDefault}
            amountError={expenseErr}
          />
        ) : null}
      </Sheet>
      {guard}
    </>
  );
}
