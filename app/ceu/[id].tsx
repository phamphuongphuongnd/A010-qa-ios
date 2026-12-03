import { useLocalSearchParams } from 'expo-router';

import { CeuEntryScreen } from '@/features/ceu/screens/CeuEntryScreen';
import { parseId } from '@/routes';

/** S-18a CEU entry — edit — owner S1. */
export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CeuEntryScreen key={id} entryId={parseId(id) ?? -1} />;
}
