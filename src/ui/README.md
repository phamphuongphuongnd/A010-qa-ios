# src/ui — Terpbook UI kit (owner 1D)

Built from the mockup's Components pages (`design/html/16…25`). Gallery with every state: route `/dev/gallery`.
All components are TypeScript, read colours from `useTheme()`, take formatted strings (`"$120.00"`, `"Tue, Dec 1 ·
10:00 AM – 12:00 PM · Community"` — use the formatters of `@/domain`) and never touch the database. Import from `@/ui`.

| Area | Components |
|---|---|
| Text / icons | `Txt variant color weight` · `Icon name size color` (own 24 px set, 51 names — see gallery) · `AnyIcon` |
| Buttons | `Button variant=primary|secondary|tonal|ghost|danger|dangerGhost size=md|sm icon block loading state` · `ButtonRow` · `IconButton` · `TextButton` · `Fab` ("+ Job", Today/Jobs only) |
| Status | `StatusChip status=<ChipStatus>` (job + `InvoiceStatus`/`ReconStatus` strings + `portal`) · `NowChip` · `W2Chip` · `Tag tone` · `CountBadge` |
| Agency | `AgencyDot color` · `AgencyName name color w2` |
| Lists | `Card flush onPress` · `ListGroup` (hairlines between children) · `ListRow title subtitle value left right chevron danger` · `SectionHeader title count actionLabel` · `GroupLabel` · `Overline` · `Amount value est tone size` · `Divider` |
| Jobs | `JobCard …status jobNumber amount est now onComplete onCancelled onNoShow onPress` · `JobRow` |
| Invoices | `SummaryStrip cells` · `AgencyHeader` · `InvoiceRow title amount status note noteTone` · `LineGroup` · `InvoiceLine title kind detail amount tags note first` · `TotalRow` |
| Billing | `BillingBreakdown steps total rulesDate onViewRules` (vertical cards from 130 % text) |
| Fields | `TextField label optional help error prefix suffix leadingIcon privacy showCount maxLength multiline` · `MoneyField cents onChangeCents` · `MilesField tenths onChangeTenths` · `TimeField value(minute of day) onChange` (5-min step) · `DateField value('YYYY-MM-DD')` · `SelectField value left onPress` · `FieldShell` |
| Choices | `Segmented options value onChange stacked` · `ChoiceChips value | values+onToggle` · `SurchargeChip label mode on` · `Switch` · `SwitchRow` · `Stepper` |
| Overlays | `Sheet visible onClose title subtitle footer dirty` (Modal) · `SheetFrame title subtitle footer dirty` (route presented as formSheet — S-04/S-04a/S-05/S-14) · `LiveTotal value` + `B` · `ConfirmDialog` (safe left, red right) · `useDiscardGuard(dirty)` · `showSnackbar({ message, actions: [{label:'Undo', onPress}] })` · `useSnackbarOffset(px)` |
| Feedback | `Banner icon title detail actionLabel tone` · `Callout tone` · `EmptyState icon title body actionLabel` · `StatCard` · `ProgressBar parts` · `Footnote` ("does math, not tax advice") |
| Layout | `Screen header footer bottomInset bottomSpace overlay` · `TitleBar title subtitle right` (tabs) · `NavBar title right` (pushed) · `ButtonBar row hint` · `Content` |
| Tabs | `useTabBarOptions()` · `TabIcon name focused` · `TAB_ICONS` |
| Logo | `AppIcon size` · `LogoMark` |

Rules kept by tests (`__tests__/kitRules.test.ts`): 48 dp frames (no hitSlop), no DB import, no hard-coded colours.
Text-size helpers: `billingStacked`, `jobActionsStacked`, `formCellBasis`, `atLeastScale` (Android 1.2999 tolerance).
