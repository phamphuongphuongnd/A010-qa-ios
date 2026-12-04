import { autoBackupDue, backupReminder } from '../auto';
import { usableLastBackup } from '../lastBackup';

/** B-02: "Last backup" in the future (clock set forward, then back) must not postpone the backup and the reminders. */
describe('last backup in the future (B-02)', () => {
  const now = new Date('2027-01-05T15:00:00Z');
  const future = '2027-02-03T09:00:00Z';

  it('usableLastBackup keeps past times, drops future / invalid ones (1 day of slack for timezones)', () => {
    expect(usableLastBackup('2027-01-01T09:00:00Z', now)).toBe('2027-01-01T09:00:00Z');
    expect(usableLastBackup('2027-01-06T10:00:00Z', now)).toBe('2027-01-06T10:00:00Z'); // < 1 day ahead
    expect(usableLastBackup(future, now)).toBeNull();
    expect(usableLastBackup('garbage', now)).toBeNull();
    expect(usableLastBackup(null, now)).toBeNull();
  });

  it('weekly backup is due right away instead of waiting for the clock to catch up', () => {
    expect(autoBackupDue('weekly', { backupFolderUri: 'x', lastBackupAt: future }, now)).toBe(true);
  });

  it('reminder falls back to the first-data date, not the impossible future backup', () => {
    expect(backupReminder(future, '2026-10-01T00:00:00Z', now)).toEqual({ due: true, days: null });
    expect(backupReminder(future, null, now)).toEqual({ due: false, days: null });
  });
});
