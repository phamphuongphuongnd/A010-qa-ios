import { useLocalSearchParams } from 'expo-router';

import { AgencyScreen } from '@/features/agencies/screens/AgencyScreen';
import { parseId } from '@/routes';

/** S-09 Agency — overview / edit — owner S1. */
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const agencyId = parseId(id);
  // A malformed id shows "not found" (agency -1 never exists).
  return <AgencyScreen key={id} agencyId={agencyId ?? -1} />;
}
