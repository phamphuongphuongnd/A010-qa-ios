import { useLocalSearchParams } from 'expo-router';

import { W2Screen } from '@/features/agencies/screens/W2Screen';
import { parseId } from '@/routes';

/** S-10 W-2 employer — edit — owner S1. */
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <W2Screen key={id} w2Id={parseId(id) ?? -1} />;
}
