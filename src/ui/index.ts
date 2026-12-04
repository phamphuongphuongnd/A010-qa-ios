/**
 * Terpbook UI kit — mockup Components pages (design/html/16…25) + repeated screen parts. Gallery: /dev/gallery.
 * Every component reads colours from `useTheme()`; nothing here touches the database. See README.md.
 */
export { Txt, type TxtProps } from './Txt';
export { AnyIcon, Icon, type IconComponent, type IconName, type IconSource } from './Icon';
export { ICONS } from './iconPaths';
export { haptics } from './haptics';
export {
  Button,
  ButtonFillContext,
  ButtonRow,
  Fab,
  FocusRing,
  IconButton,
  TextButton,
  type ButtonProps,
  type ButtonState,
  type ButtonVariant,
} from './Button';
export {
  CHIP_STATUSES,
  CountBadge,
  NowChip,
  STATUS_LOOK,
  StatusChip,
  TONE_COLORS,
  Tag,
  W2Chip,
  statusLabel,
  type ChipStatus,
  type ChipTone,
} from './Chips';
export { AgencyDot, AgencyName } from './Agency';
export { Amount, Card, CardSlice, Divider, GroupLabel, ListGroup, ListGroupSlice, ListRow, Overline, SectionHeader, type ListRowProps } from './Card';
export { JobCard, JobRow, type JobCardProps } from './JobCard';
export { AgencyHeader, InvoiceLine, InvoiceRow, LineGroup, SummaryStrip, TotalRow, type StripCell } from './Invoice';
export { BillingBreakdown, type BillingStep } from './BillingBreakdown';
export {
  DateField,
  FieldShell,
  MilesField,
  MoneyField,
  SelectField,
  TextField,
  TimeField,
  formatDateField,
  useInputBox,
  type FieldState,
  type MilesFieldProps,
  type MoneyFieldProps,
  type TextFieldProps,
} from './Fields';
export {
  MAX_CENTS,
  MAX_TENTHS,
  cleanMilesTyping,
  cleanMoneyTyping,
  editMoneyField,
  formatMilesField,
  formatMoneyField,
  parseMiles,
  parseMoney,
  snapToStep,
} from './numberInput';
export { ChoiceChips, Segmented, Stepper, SurchargeChip, Switch, SwitchRow, type Choice } from './Selection';
export { Banner, Callout, EmptyState, Footnote, ProgressBar, StatCard, type CalloutTone } from './Feedback';
export {
  B,
  ConfirmDialog,
  DialogCard,
  DiscardDialog,
  CompactSheetFooter,
  LiveTotal,
  Sheet,
  SheetFooter,
  SheetFrame,
  SheetHeader,
  SheetSurface,
  SnackbarCard,
  SnackbarHost,
  hideSnackbar,
  showSnackbar,
  useDiscardGuard,
  TAB_SNACK_OFFSET,
  useSnackbarOffset,
  type DialogCardProps,
  type SnackbarAction,
  type SnackbarOptions,
} from './Overlays';
export { ButtonBar, Content, NavBar, Screen, TitleBar } from './Layout';
export { TAB_ICONS, tabA11yLabel, TabIcon, tabLabelMaxScale, useTabBarOptions } from './TabBar';
export { AppIcon, LogoMark } from './Logo';
export { TOUCH_MIN } from './touch';
export { clearCrash, CrashScreen, installCrashHandler, isCrashed, reportCrash, useCrashed } from './Crash';
export { amountRowStacked, atLeastScale, billingStacked, formCellBasis, jobActionsStacked, segmentedLayout, segmentedStacked } from './textLayout';
