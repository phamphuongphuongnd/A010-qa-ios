import { readFileSync } from 'fs';
import { join } from 'path';

/** B-08: every tab screen lifts the snackbar above the tab bar (Today / Jobs use their FAB clearance, the rest this). */
const root = join(__dirname, '..', '..');
const src = (p: string) => readFileSync(join(root, p), 'utf8');

describe('snackbar clears the tab bar (B-08)', () => {
  it.each([
    'src/features/invoices/screens/InvoicesScreen.tsx',
    'src/features/reports/screens/ReportsScreen.tsx',
    'src/features/settings/screens/MoreScreen.tsx',
  ])('%s calls useSnackbarOffset(TAB_SNACK_OFFSET)', (file) => {
    expect(src(file)).toContain('useSnackbarOffset(TAB_SNACK_OFFSET)');
  });
  it.each(['src/features/today/TodayScreen.tsx', 'src/features/jobs/screens/JobsScreen.tsx'])('%s keeps its FAB clearance', (file) => {
    expect(src(file)).toContain('useSnackbarOffset(FAB_CLEARANCE)');
  });
});
