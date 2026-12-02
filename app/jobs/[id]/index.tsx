import { useLocalSearchParams } from 'expo-router';

import { JobDetailScreen } from '@/features/jobs/screens/JobDetailScreen';
import { parseId } from '@/routes';

/** S-06 Job detail. */
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <JobDetailScreen jobId={parseId(id) ?? -1} />;
}
