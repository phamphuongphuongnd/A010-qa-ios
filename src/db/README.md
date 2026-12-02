# src/db — SQLite (expo-sqlite + Drizzle) · owner 1C

schema.ts (product.md §7) → `npx drizzle-kit generate` → drizzle/ (bundled by drizzle/migrations.js, run by `ensureMigrated()`
+ `assertSchema` table check). Repos are synchronous, take the db first; money/billing writes go through `src/services`
(engine injected: `ServiceDeps.engine`, real one wired in `src/services/engine.ts` — `TODO(merge 1B)`). Tests: better-sqlite3
(`makeTestDb`) + `makeFakeEngine`. Rate profile JSON: zod in rules.ts, same type as `RateProfile` (compile-time check).

## Choices where product.md was open (1 line each)
- Stored invoice status = draft · finalized · sent · submitted · closed_short; Ready to send / Partially paid / Paid / Overdue are derived (`invoiceStatus`).
- Finalized (number given, PDF made) locks its jobs like Sent; Reopen of a finalized one keeps the revision, of a sent / submitted one → revision + 1; closed_short can't be reopened.
- Job whose period is already finalized / sent → the agency's oldest later Draft, else a Draft of today's period (tag `earlier_period`); "Finalize now" before the period ends → a 2nd Draft of the same period.
- Editing / changing the outcome of a closed job keeps its Rule snapshot; the billing cycle, net days and prefix always come from the current profile; another agency → fresh snapshot.
- Recalculate re-bills closed jobs on Drafts only (fresh snapshot, may move to another Draft if the cycle changed); not-billable jobs (no invoice) are left alone.
- A Draft that loses its last job is deleted when it was never numbered and has no payment.
- W-2 job: wage snapshot on close; cancelled / no-show W-2 = $0; Team forced off.
- Payments only on Sent / Submitted; deleting a payment of a closed_short invoice updates `closed_short_cents`.
- Line notes survive a Draft rebuild (matched by job + line position); `invoice_lines.description` is null → screens format the line.
- `rate_cents` may hold a decimal per-mile rate (72.5) — SQLite keeps it as REAL.
- Holidays: US federal list on actual dates (not observed), added by `ensureFederalHolidays(db, years)`; the sample adds 2025–2027 (app start should add this + next year — S1).
- Sample: history jobs start 9:00 AM (actual = booked); Bridge Nov 1–15 submitted Nov 16; W-2 jobs typed `vri`; settings filled only when empty.
- Remove sample also deletes what the user added to a sample agency / employer; settings reset only while still the sample values; holidays stay.
