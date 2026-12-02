# Bill completed Jobs on Actual time, cancellations on Booked time

Completed Jobs are billed from Actual time (rounded up to the Agency's increment, then raised to the Minimum), so a Job that
ends early bills fewer hours than were booked; cancelled and no-show Jobs are billed from Booked time. Phương chose this over
"greater of booked or actual" (2026-12-02) because it matches how most agencies audit invoices against sign-in sheets, and
keeps the number on the invoice defensible. Interpreters whose agency guarantees the booked hours can still edit Actual end
to the booked end on that Job.

## Consequences
- The engine needs both Booked and Actual time on every completed Job; Actual defaults to Booked when the user taps Complete.
- A per-Agency "pay booked time when ending early" switch is deliberately not in 1.0; add it only if testers ask.
