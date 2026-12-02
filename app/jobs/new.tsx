import { useLocalSearchParams } from 'expo-router';

import { JobFormScreen } from '@/features/jobs/screens/JobFormScreen';
import { parseId } from '@/routes';

/** S-03 Job form — new (`done=1` "Already done", `agencyId` preselected, `from` = duplicate of a job). */
export default function Route() {
  const p = useLocalSearchParams<{ agencyId?: string; done?: string; from?: string }>();
  const from = parseId(p.from);
  return <JobFormScreen key={from ?? 'new'} from={from} agencyId={parseId(p.agencyId)} done={p.done === '1'} />;
}
