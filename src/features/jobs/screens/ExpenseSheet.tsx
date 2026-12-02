/**
 * S-04a Expense (sheet route) for a saved job: Type · Amount · Agency reimburses (default from the Rate profile) · Note.
 * Add / Save / Remove write the job's expenses at once (a closed job on a Draft is billed again).
 */
import { useEffect, useState } from 'react';

import { dateOf, formatDayDate, type ExpenseInput, type ExpenseKind } from '@/domain';

import { db, useLive } from '@/db';
import { getRateProfile } from '@/db/repos/agencies';
import { getJobWithExpenses } from '@/db/repos/jobs';
import { t } from '@/i18n';
import { appDeps } from '@/services';
import { updateJob } from '@/services/jobs';
import { router } from '@/services/router';
import { Button, SheetFrame, Txt } from '@/ui';

import { errorText } from '../actions';
import { ExpenseFields, expenseDraft, expenseInput, type ExpenseDraft } from '../components';
import { payerOf, shortName } from '../model';

export function ExpenseSheet({ jobId, expenseId }: { jobId: number; expenseId: number | null }) {
  const job = useLive(() => getJobWithExpenses(db, jobId), [jobId], ['jobs', 'expenses']);
  const reimburseDefault = (k: ExpenseKind) => {
    if (!job || job.agencyId === null || (k !== 'parking' && k !== 'tolls')) return false;
    try {
      return (job.ruleSnapshot ?? getRateProfile(db, job.agencyId)).reimburseParkingTollsByDefault;
    } catch {
      return false;
    }
  };
  const existing = job && expenseId !== null ? (job.expenses.find((e) => e.id === expenseId) ?? null) : null;
  const [initial] = useState<ExpenseDraft>(() =>
    expenseDraft(existing ? { kind: existing.kind, amountCents: existing.amountCents, reimbursable: existing.reimbursable, note: existing.note ?? undefined } : null, reimburseDefault),
  );
  const [draft, setDraft] = useState<ExpenseDraft>(initial);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (leaving) router.back();
  }, [leaving]);

  if (!job || (expenseId !== null && !existing && !leaving)) {
    return (
      <SheetFrame title={t('jobs:s04a.editTitle')}>
        <Txt>{t('jobs:errors.notFound')}</Txt>
      </SheetFrame>
    );
  }

  const payer = payerOf(db, job);
  const agencyShort = shortName(payer?.name ?? '');
  const others: ExpenseInput[] = job.expenses
    .filter((e) => e.id !== expenseId)
    .map((e) => ({ kind: e.kind, amountCents: e.amountCents, reimbursable: e.reimbursable, ...(e.note ? { note: e.note } : {}) }));

  const write = (list: ExpenseInput[]) => {
    try {
      updateJob(appDeps(), jobId, { expenses: list });
      setLeaving(true);
    } catch (e) {
      setError(errorText(e));
    }
  };
  const submit = () => {
    if (!draft.amountCents) {
      setAmountError(t('jobs:s04a.amountRequired'));
      return;
    }
    const e = expenseInput(draft);
    if (existing) {
      const index = job.expenses.findIndex((x) => x.id === existing.id);
      const list = [...others];
      list.splice(index, 0, e);
      write(list);
    } else write([...others, e]);
  };

  return (
    <SheetFrame
      title={existing ? t('jobs:s04a.editTitle') : t('jobs:s04a.addTitle')}
      subtitle={[payer ? agencyShort : null, formatDayDate(dateOf(job.bookedStart))].filter(Boolean).join(' · ')}
      dirty={JSON.stringify(draft) !== JSON.stringify(initial) && !leaving}
      footer={
        <>
          {error ? (
            <Txt variant="caption" color="danger" accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
          <Button label={existing ? t('common:actions.save') : t('jobs:s04a.add')} onPress={submit} block />
          {existing ? <Button variant="dangerGhost" label={t('jobs:s04a.remove')} onPress={() => write(others)} block /> : null}
        </>
      }
    >
      <ExpenseFields
        draft={draft}
        onChange={(d) => {
          setDraft(d);
          setAmountError(null);
          setError(null);
        }}
        agencyShort={agencyShort}
        w2={job.w2Id !== null}
        reimburseDefault={reimburseDefault}
        amountError={amountError}
      />
    </SheetFrame>
  );
}
