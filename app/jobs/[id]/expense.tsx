import { useLocalSearchParams } from 'expo-router';

import { ExpenseSheet } from '@/features/jobs/screens/ExpenseSheet';
import { parseId } from '@/routes';

/** S-04a Expense (sheet) — new, or `expenseId` to edit one. */
export default function Route() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId?: string }>();
  return <ExpenseSheet jobId={parseId(id) ?? -1} expenseId={parseId(expenseId)} />;
}
