import { useLocalSearchParams } from 'expo-router';

import { AgencyScreen } from '@/features/agencies/screens/AgencyScreen';

/** S-09 Agency — create (`firstRun` from S-01: Save lands on Today) — owner S1. */
export default function Route() {
  const { firstRun } = useLocalSearchParams<{ firstRun?: string }>();
  return <AgencyScreen agencyId={null} firstRun={firstRun === '1'} />;
}
