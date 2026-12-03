import { useLocalSearchParams } from 'expo-router';

import { CompleteSheet } from '@/features/jobs/screens/CompleteSheet';
import { parseId } from '@/routes';

/** S-04 Complete job (sheet). */
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CompleteSheet jobId={parseId(id) ?? -1} />;
}
