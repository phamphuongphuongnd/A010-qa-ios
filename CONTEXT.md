# Terpbook

A job log and per-agency invoicing app for freelance ASL interpreters: describe each agency's pay rules once, log every job
on the phone, and let the app apply those rules and build one invoice per agency on that agency's own billing cycle.

## Language

**Agency**: a company that books the interpreter for freelance (1099) jobs and pays by invoice or through its own portal. _Avoid_: client, customer

**Rate profile**: one Agency's full set of pay rules (rates, Minimum, Rounding increment, Surcharges, Cancellation tiers, Travel, billing cycle). _Avoid_: template, contract (alone)

**W-2 source**: an employer (VRS provider, school) that pays the interpreter a wage; logged for hours and income, never invoiced. _Avoid_: employer agency

**Job**: one booked interpreting assignment for one Agency or W-2 source, with Booked time, a status and, once closed, its billed lines. _Avoid_: shift (for freelance work), gig, appointment

**Assignment type**: what kind of setting the Job is (Medical, Legal, Educational, Community, VRI, Other); may change the hourly rate. _Avoid_: category

**Booked time**: the start and end the Agency scheduled. _Avoid_: planned time

**Actual time**: the start and end the interpreter actually worked; the basis of Billable hours for a completed Job. _Avoid_: real time

**Billable hours**: the hours charged for a Job after Rounding increment and Minimum are applied. _Avoid_: paid hours, worked hours

**Minimum**: the fewest hours an Agency pays for any Job (e.g. 2 hours). _Avoid_: floor

**Rounding increment**: the step Actual time is rounded up to (none, 15, 30 or 60 minutes). _Avoid_: billing increment

**Cancellation tier**: one band of Notice with the percent of hours the Agency still pays. _Avoid_: cancel policy (for a single band)

**Notice**: how long before the Booked start the interpreter was told of a cancellation. _Avoid_: lead time

**Late cancellation**: a cancelled Job whose Notice falls in a paying Cancellation tier. _Avoid_: short-notice cancel

**No-show**: the interpreter arrived but the consumer or requester did not; paid at the Agency's no-show percent. _Avoid_: missed appointment

**Team job**: a Job worked with a second interpreter, billed at the team rate. _Avoid_: co-interpreting (alone)

**Surcharge**: an extra charge on top of the rate for After-hours, Weekend/Holiday or Short-notice work, either per hour or a percent. _Avoid_: premium, differential

**Travel**: mileage and travel time an Agency pays beyond its free threshold. _Avoid_: commute

**Expense**: a cost tied to a Job (parking, tolls, meals…); Reimbursable when the Agency pays it back on the Invoice. _Avoid_: cost

**Rule snapshot**: the copy of the Rate profile saved into a Job when it is closed, so later rule edits don't change past Jobs.

**Invoice**: one bill to one Agency covering closed Jobs in one Billing period; Draft → Sent → Partially paid / Paid, or Overdue. _Avoid_: bill, statement

**Billing period**: the span an Agency's Invoice covers (per job, weekly, biweekly, semi-monthly, monthly). _Avoid_: pay period

**Revision**: a reopened Sent Invoice re-issued with the same number plus `-R1`, `-R2`. _Avoid_: amendment, credit note

**Portal agency**: an Agency that takes invoices in its own online system; Terpbook builds a Reconciliation period instead of a PDF. _Avoid_: platform agency

**Reconciliation period**: the Portal agency's equivalent of an Invoice: what Terpbook expects to be paid for a Billing period, to compare with what arrives.

**Payment**: money received from an Agency against an Invoice or Reconciliation period. _Avoid_: deposit

**Short-pay**: a Payment total below the expected amount once the interpreter marks it final. _Avoid_: underpayment (fine in UI copy)

**Set-aside**: the user's chosen percent of 1099 Payments received to keep for taxes and retirement; arithmetic only, not tax advice. _Avoid_: tax estimate

**CEU**: a continuing-education unit logged to keep certification (RID PS / GS). _Avoid_: credit hour

## Relationships
- An **Agency** has exactly one current **Rate profile**; a closed **Job** keeps a **Rule snapshot** of it.
- A **Job** belongs to one **Agency** or one **W-2 source**; only Agency Jobs reach an **Invoice** or **Reconciliation period**.
- Each **Agency** has at most one open **Invoice** (or Reconciliation period) per **Billing period**.
- A **Payment** belongs to one Invoice or Reconciliation period; their sum against the expected total reveals a **Short-pay**.

## Example dialogue
> **Dev:** "The 9:00–10:10 medical Job for Lakeside ended early — do we bill the booked two hours?"
> **Domain expert:** "No — Billable hours come from Actual time: 70 minutes rounds up to 75, then Lakeside's 2-hour Minimum makes it 2.0. If they'd cancelled the day before, the Cancellation tier would apply to the Booked time instead."

## Flagged ambiguities
- "Shift" in the idea file meant any Job; resolved: freelance work is a **Job**, "shift" is only used informally for W-2 work.
- "Template / hợp đồng mẫu" meant the per-Agency rules; resolved: **Rate profile**.
