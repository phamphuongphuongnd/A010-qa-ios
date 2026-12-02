import { useLocalSearchParams } from 'expo-router';

import { JobFormScreen } from '@/features/jobs/screens/JobFormScreen';
import { parseId } from '@/routes';

/** S-03 Job form — edit. */
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobId = parseId(id);
  return <JobFormScreen key={jobId ?? 'none'} jobId={jobId ?? -1} />;
}
