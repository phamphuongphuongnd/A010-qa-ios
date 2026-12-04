# src/domain — Terpbook engine (1B)

Pure TypeScript (no React Native / Expo / SQLite). Import only from `@/domain` (`index.ts`). Rules: `product.md` §3;
terms: `CONTEXT.md`; contract with the DB: `types.ts` (shared with 1C — change only by adding optional fields).

## Units
- Money integer cents; minutes integer; miles integer tenths. Every line = round half-up once; total = sum of lines.
- Hourly with surcharges is exact: held as an integer in 1/10000 cent (`hourlyScaled`); `BilledLine.rateCents` may carry
  a fraction (12.5% of $55 → 6187.5).
- Times are wall-clock `YYYY-MM-DDTHH:mm`, computed zone-less (DST never moves a Job). Nothing reads the clock: pass `today`.

## API
- `billJob(job, profile, { holidays })` → `JobBilling` (§3.1–§3.7) · `estimateJob` (Upcoming = completed at booked times) ·
  `payW2(start, end, wageCents)` · `surchargeStates(job, profile, ctx)` (S-03 / S-06 chips) · `spanMinutes` (+1 day / > 16 h).
- `periodFor(date, cycle)` · `nextPeriod` · `dueDate(issued, netDays, paySchedule?)` · `submitDeadline(bookedEnd, days)` · `invoiceNumber(prefix, n, revision)` ·
  `invoiceStatus` / `reconStatus(state, today)` · `outstandingCents` · `daysOverdue` · `suggestCuts(lines, shortfall)`.
- `setAside(received, percents)` · `receivedInPeriod` · `setAsidePeriod` · `describeSetAside`.
- `describeProfile(profile, { portal })` (S-09) · `profileSummaryLine` (S-08) · `explainJob(job, profile, billing, { agencyName })`
  → `{ rows, sentence }` (S-06 rows, S-12 sentence) · `outcomePreview` (S-05 live text) · `format*` helpers.
- `defaultRateProfile(name, today)` (§5.1) · `usFederalHolidays(year)` (S-21) · `fixtures/sample.ts` (§8 data + expected numbers).

## Decisions where product.md is silent (one line each)
- Completed Jobs use **Actual** start for After-hours (whole job) and Weekend/holiday; cancellations / no-shows use Booked start.
- A Job crossing midnight takes Weekend/holiday from its **start** date.
- A mileage / travel-time line of $0.00 (all miles free) is **not** emitted; S-06 still shows "… unpaid → $0.00".
- Cancellation / no-show percent × minutes is rounded half-up to a **whole minute**, and the amount uses those minutes.
- "Only hours in window" split lines are ordered plain first, window second; the Minimum / Rounded tag goes on the line that
  holds the Job's last minute.
- "Only hours in window" forced **On** by the user on a Job with no minute in the window → the whole Job gets it.
- An After-hours window with From = To is empty (never auto-on); a per-job override of a surcharge the profile has off is ignored.
- Notice given after the booked start falls in the last (shortest) tier.
- No-show percent 0% still pays Travel (billable, service $0); only a 0% **cancellation** is "Not billable".
- Reimbursable expenses go on the invoice for every billable outcome (also late cancellations).
- Short notice exactly at the threshold (24 h 0 min) is **not** short notice (rule says "<").
- Possible cuts: among lines matching the shortfall, Late cancel / No-show / Minimum lines come first (so LKS-100's
  $120.00 shortfall lists the Nov 9 No-show before the Nov 3 $120.00 Medical line, which also matches).
- Status: Paid wins over Overdue; Overdue wins over Partially paid (§3.9); an unsent (or reopened) invoice is Draft /
  Ready to send whatever was paid; Outstanding of a Closed-short invoice is 0.
- S-12 sentences use the short agency name the caller passes ("Lakeside"); a Job with no minimum / rounding / surcharge /
  cancellation gets no sentence.
- Federal holidays are listed on their calendar date, not the observed weekday.
- `defaultRateProfile`: disabled surcharges keep placeholder amounts (+$10/h, 6 PM–7 AM, < 24 h); "Remind me when a period
  ends" defaults on.
