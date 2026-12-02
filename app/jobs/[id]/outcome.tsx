import { useLocalSearchParams } from 'expo-router';

import { OutcomeSheet } from '@/features/jobs/screens/OutcomeSheet';
import { parseId } from '@/routes';

/** S-05 Cancelled / No-show (sheet) — `outcome` picks the tab it opens on. */
export default function Route() {
  const { id, outcome } = useLocalSearchParams<{ id: string; outcome?: string }>();
  return <OutcomeSheet jobId={parseId(id) ?? -1} outcome={outcome === 'no_show' ? 'no_show' : 'cancelled'} />;
}
