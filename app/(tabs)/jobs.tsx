import { useLocalSearchParams } from 'expo-router';

import { JobsScreen } from '@/features/jobs/screens/JobsScreen';
import { parseId, type JobsSegment } from '@/routes';

const SEGMENTS: readonly JobsSegment[] = ['upcoming', 'past', 'all'];

/** S-07 Jobs — tab 2 (`segment`, `agencyId` from links). */
export default function Route() {
  const p = useLocalSearchParams<{ segment?: string; agencyId?: string }>();
  const segment = SEGMENTS.find((s) => s === p.segment) ?? null;
  return <JobsScreen segment={segment} agencyId={parseId(p.agencyId)} />;
}
