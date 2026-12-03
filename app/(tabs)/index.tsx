import { TodayScreen } from '@/features/today/TodayScreen';
import { perfMark } from '@/perf/marks';

/** S-02 Today — tab 1, the app's home. */
export default function Route() {
  perfMark('todayRoute');
  return <TodayScreen />;
}
