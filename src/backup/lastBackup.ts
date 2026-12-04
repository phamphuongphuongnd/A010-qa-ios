/**
 * B-02: a "last backup" time in the future (the phone's clock was set forward, then back) must not postpone the weekly
 * backup and the reminders until the clock catches up. Pure; no imports so Today / notifications can use it cheaply.
 * One day of slack so a timezone change (the stored time is local, no offset) never makes a real backup look invalid.
 */
const SLACK_MS = 24 * 60 * 60 * 1000;

/** `last` when it is a valid time that is not in the future; else null (treated as "never backed up"). */
export function usableLastBackup(last: string | null | undefined, now: Date): string | null {
  if (!last) return null;
  const t = new Date(last).getTime();
  if (Number.isNaN(t) || t > now.getTime() + SLACK_MS) return null;
  return last;
}
