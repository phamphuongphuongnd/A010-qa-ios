import { useLocalSearchParams } from 'expo-router';

import { AgencyScreen } from '@/features/agencies/screens/AgencyScreen';
import { SectionScreen } from '@/features/agencies/screens/SectionScreen';
import { parseId, parseSection } from '@/routes';

/** S-09a–S-09f Rate profile page (`id` = new while creating) — owner S1. */
export default function Route() {
  const { id, section } = useLocalSearchParams<{ id: string; section: string }>();
  const s = parseSection(section);
  if (!s) return <AgencyScreen agencyId={-1} />;
  return <SectionScreen agencyId={id === 'new' ? null : (parseId(id) ?? -1)} section={s} />;
}
