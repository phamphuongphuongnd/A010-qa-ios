# Bill completed Jobs on Actual time, cancellations on Booked time

Completed Jobs are billed from Actual time (rounded up to the Agency's increment, then raised to the Minimum), so a Job that
ends early bills fewer hours than were booked; cancelled and no-show Jobs are billed from Booked time. Phương chose this over
"greater of booked or actual" (2026-12-02) because it matches how most agencies audit invoices against sign-in sheets, and
keeps the number on the invoice defensible. Interpreters whose agency guarantees the booked hours can still edit Actual end
to the booked end on that Job.

## Consequences
- The engine needs both Booked and Actual time on every completed Job; Actual defaults to Booked when the user taps Complete.
- **Amended 2026-12-04:** the per-Agency switch now exists (`earlyFinish: 'actual' | 'booked'`, default `'actual'`, so every
  stored profile keeps today's behaviour). The agency survey (docs/khao-sat-thuc-te-2026-12-04.md) found agencies that bill
  "the minimum or the scheduled time" (Vital Signs) and the whole requested time for 2–8 h bookings (ASLMO). With `'booked'` a
  completed job bills `max(rounded actual, Minimum, Booked)`; a job that runs long still bills the time worked.
