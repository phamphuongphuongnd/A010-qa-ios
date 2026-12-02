import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { t } from '@/i18n';
import { AGENCY_COLORS, COLOR_NAMES, TYPE_NAMES, palettes, useTheme, type ColorKey, type ThemePreference, type TypeKey } from '@/theme';
import { setThemePreference, useThemePreference } from '@/theme/preference';
import {
  AgencyDot,
  AgencyHeader,
  AgencyName,
  AppIcon,
  B,
  Banner,
  BillingBreakdown,
  Button,
  ButtonRow,
  CHIP_STATUSES,
  Callout,
  Card,
  ChoiceChips,
  ConfirmDialog,
  CountBadge,
  DateField,
  DialogCard,
  EmptyState,
  Fab,
  Footnote,
  GroupLabel,
  ICONS,
  Icon,
  IconButton,
  InvoiceLine,
  InvoiceRow,
  JobCard,
  JobRow,
  LineGroup,
  ListGroup,
  ListRow,
  LiveTotal,
  LogoMark,
  MilesField,
  MoneyField,
  NavBar,
  NowChip,
  Overline,
  ProgressBar,
  Screen,
  SectionHeader,
  Segmented,
  SelectField,
  Sheet,
  SheetSurface,
  SnackbarCard,
  StatCard,
  StatusChip,
  Stepper,
  SummaryStrip,
  SurchargeChip,
  Switch,
  SwitchRow,
  TAB_ICONS,
  TabIcon,
  Tag,
  TextButton,
  TextField,
  TimeField,
  TitleBar,
  TotalRow,
  Txt,
  W2Chip,
  showSnackbar,
  type BillingStep,
  type ButtonState,
  type IconName,
} from '@/ui';

/**
 * UI kit gallery (1D, PLAN.md Phase 1): every component of the mockup's Components pages (design/html/16…25) in every
 * state, with the sample data of product.md §8, to compare with the mockup in Light and Dark. The Appearance switch at
 * the top is the real Settings › Appearance (settings.theme) — it re-themes the whole app and the system bars.
 */
export default function Gallery() {
  const preference = useThemePreference();
  const { fontScale, width } = useWindowDimensions();
  const { scheme } = useTheme();
  return (
    <Screen header={<NavBar title={t('ui:gallery.title')} />}>
      <Section title="Appearance">
        <Segmented<ThemePreference>
          accessibilityLabel="Appearance"
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          value={preference}
          onChange={setThemePreference}
        />
        <Txt variant="caption" color="inkMuted">{`Theme ${scheme} · ${Math.round(width)} dp · text ${Math.round(fontScale * 100)} %`}</Txt>
        <View style={styles.row}>
          <AppIcon size={64} />
          <LogoMark size={40} />
          <Txt style={{ fontFamily: 'IBMPlexSans_700Bold', fontSize: 24, lineHeight: 30 }}>Terpbook</Txt>
        </View>
      </Section>

      <ColorsSection />
      <TypeSection />
      <ButtonsSection />
      <ChipsSection />
      <AgencySection />
      <JobsSection />
      <InvoicesSection />
      <BillingSection />
      <FormsSection />
      <SheetSection />
      <NavigationSection />
      <FeedbackSection />
      <IconsSection />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <Txt variant="titleLg" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 28 }}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

function Label({ children }: { children: string }) {
  return (
    <Txt variant="overline" color="inkMuted">
      {children}
    </Txt>
  );
}

// ------------------------------------------------------------------ colours / type

function ColorsSection() {
  const { colors, scheme } = useTheme();
  const camel = (n: string) => n.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase()) as ColorKey;
  return (
    <Section title="Colours">
      <View style={styles.wrap}>
        {COLOR_NAMES.filter((n) => !n.startsWith('agency-') && !n.startsWith('paper')).map((n) => (
          <View key={n} style={styles.swatch}>
            <View style={[styles.swatchBox, { backgroundColor: colors[camel(n)], borderColor: colors.line }]} />
            <Txt variant="caption" numberOfLines={1}>
              {n}
            </Txt>
            <Txt variant="caption" color="inkMuted">
              {palettes[scheme][camel(n)]}
            </Txt>
          </View>
        ))}
      </View>
    </Section>
  );
}

function TypeSection() {
  const sample: Record<string, string> = {
    display: 'Every agency’s rules, applied for you.',
    'title-lg': 'Today',
    title: 'Complete job',
    headline: 'Needs closing',
    body: 'Keep it general — no consumer names or health details.',
    'body-strong': 'Lakeside Interpreting',
    callout: 'Tue, Dec 1 · 10:00 AM – 12:00 PM · Community',
    label: 'Actual start',
    caption: 'Rules as of Nov 17, 2026',
    overline: 'Services',
    'amount-xl': '$978.00',
    'amount-lg': '$1,056.00',
    amount: '$120.00',
  };
  return (
    <Section title="Type · IBM Plex Sans">
      {TYPE_NAMES.map((n) => (
        <View key={n}>
          <Txt variant="caption" color="inkMuted">
            {n}
          </Txt>
          <Txt variant={n.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()) as TypeKey}>{sample[n]}</Txt>
        </View>
      ))}
    </Section>
  );
}

// ------------------------------------------------------------------ buttons

function ButtonsSection() {
  const states: ButtonState[] = ['default', 'pressed', 'focused', 'disabled', 'loading'];
  return (
    <Section title="Button">
      <Label>Variants</Label>
      <View style={styles.wrapGap}>
        <Button icon="check" label="Complete" onPress={() => {}} />
        <Button variant="secondary" label="Cancelled" onPress={() => {}} />
        <Button variant="tonal" label="Review" onPress={() => {}} />
        <Button variant="ghost" icon="plus" label="Add expense" onPress={() => {}} />
        <Button variant="danger" label="Delete all data" onPress={() => {}} />
        <Button variant="dangerGhost" icon="trash" label="Delete job" onPress={() => {}} />
      </View>
      <Label>States — primary</Label>
      <View style={styles.wrapGap}>
        {states.map((s) => (
          <Button key={s} state={s} label={s[0]!.toUpperCase() + s.slice(1)} onPress={() => {}} />
        ))}
      </View>
      <Label>States — secondary</Label>
      <View style={styles.wrapGap}>
        {states.map((s) => (
          <Button key={s} variant="secondary" state={s} label={s[0]!.toUpperCase() + s.slice(1)} onPress={() => {}} />
        ))}
      </View>
      <Label>Quick actions on a job card (48 px)</Label>
      <ButtonRow>
        <Button variant="tonal" size="sm" icon="check" label="Complete" onPress={() => {}} />
        <Button variant="secondary" size="sm" label="Cancelled" onPress={() => {}} />
        <Button variant="secondary" size="sm" label="No-show" onPress={() => {}} />
      </ButtonRow>
      <Label>Icon · text buttons</Label>
      <View style={styles.row}>
        <IconButton icon="chev-l" accessibilityLabel="Back" onPress={() => {}} />
        <IconButton icon="x" accessibilityLabel="Close" onPress={() => {}} />
        <IconButton icon="share" tone="brand" accessibilityLabel="Share" onPress={() => {}} />
        <TextButton label="Save" onPress={() => {}} />
        <TextButton label="Remove" tone="danger" onPress={() => {}} />
      </View>
      <Button block label="Block primary · Review & send" onPress={() => {}} />
    </Section>
  );
}

// ------------------------------------------------------------------ chips / agency

function ChipsSection() {
  const job = CHIP_STATUSES.slice(0, 6);
  const inv = CHIP_STATUSES.slice(6);
  return (
    <Section title="Status chip">
      <Label>Job</Label>
      <View style={styles.wrapChips}>
        {job.map((s) => (
          <StatusChip key={s} status={s} />
        ))}
      </View>
      <Label>Invoice & reconciliation</Label>
      <View style={styles.wrapChips}>
        {inv.map((s) => (
          <StatusChip key={s} status={s} />
        ))}
      </View>
      <Label>Other</Label>
      <View style={styles.wrapChips}>
        <NowChip />
        <W2Chip />
        <Tag label="Minimum applied" />
        <Tag label="Late cancel 100%" tone="warn" />
        <Tag label="Matches the shortfall" tone="warn" />
        <CountBadge count={2} />
        <CountBadge count={7} tone="neutral" />
      </View>
    </Section>
  );
}

const AGENCY_NAMES = ['Lakeside Interpreting', 'Bridge Access Network', 'Metro Legal Language Services', 'Agency 4', 'Agency 5', 'Agency 6', 'Agency 7', 'SignLink VRS'];

function AgencySection() {
  return (
    <Section title="Agency dot">
      <View style={{ gap: 10 }}>
        {AGENCY_COLORS.map((c, i) => (
          <View key={c} style={styles.row}>
            <AgencyName name={AGENCY_NAMES[i]!} color={c} w2={c === 'slate'} />
            <Txt variant="caption" color="inkMuted">{`agency-${c}`}</Txt>
          </View>
        ))}
      </View>
    </Section>
  );
}

// ------------------------------------------------------------------ jobs / invoices / billing

function JobsSection() {
  return (
    <Section title="Job card">
      <Label>Needs closing</Label>
      <JobCard
        agencyName="Lakeside Interpreting"
        agencyColor="blue"
        when="Tue, Dec 1 · 10:00 AM – 12:00 PM · Community"
        status="needs_closing"
        jobNumber="LKS-55790"
        onComplete={() => {}}
        onCancelled={() => {}}
        onNoShow={() => {}}
        onPress={() => {}}
      />
      <Label>Today / upcoming</Label>
      <JobCard
        agencyName="Lakeside Interpreting"
        agencyColor="blue"
        when="1:00 – 3:00 PM · Medical"
        status="upcoming"
        jobNumber="LKS-55821"
        amount="$120.00"
        est
        onPress={() => {}}
      />
      <JobCard agencyName="Bridge Access Network" agencyColor="orange" when="8:00 – 9:00 AM · Educational" status="upcoming" now onPress={() => {}} />
      <Label>Row in Jobs list</Label>
      <GroupLabel label="Mon, Nov 30" />
      <ListGroup>
        <JobRow agencyName="Metro Legal Language Services" agencyColor="purple" when="9:00 – 11:00 AM · Legal" status="completed" amount="$199.57" onPress={() => {}} />
        <JobRow agencyName="Bridge Access Network" agencyColor="orange" when="8:00 – 10:00 AM · Educational" status="cancelled_billable" amount="$90.00" onPress={() => {}} />
        <JobRow agencyName="SignLink VRS" agencyColor="slate" w2 when="8:00 AM – 12:00 PM" status="completed" amount="$128.00" est onPress={() => {}} />
      </ListGroup>
    </Section>
  );
}

function InvoicesSection() {
  return (
    <Section title="Invoice row">
      <Label>Summary strip</Label>
      <SummaryStrip
        cells={[
          { label: 'Outstanding', value: '$1,056.00' },
          { label: 'Overdue', value: '$637.50', icon: 'bang', tone: 'alert' },
        ]}
      />
      <Label>Invoice rows (S-11)</Label>
      <AgencyHeader name="Metro Legal Language Services" color="purple" />
      <ListGroup>
        <InvoiceRow title="MLLS-6 · Oct 2026" amount="$637.50" status="overdue" note="16 days overdue" noteTone="alert" onPress={() => {}} />
        <InvoiceRow title="Draft · Nov 2026" amount="$1,076.42" status="ready_to_send" note="4 jobs" onPress={() => {}} />
      </ListGroup>
      <Label>Invoice line (S-12)</Label>
      <Card flush>
        <LineGroup label="Services" amount="$240.00" />
        <InvoiceLine first title="Nov 17" kind="Medical" detail="#LKS-55612 · 2.0 h × $60.00" amount="$120.00" tags={[{ label: 'Minimum applied' }]} />
        <InvoiceLine
          title="Nov 23"
          kind="Medical"
          detail="#LKS-55671 · 2.0 h × $60.00"
          amount="$120.00"
          tags={[{ label: 'No-show', tone: 'warn' }]}
          note="Agency confirmed the no-show at 2:30 PM."
        />
        <TotalRow left="Paid $0.00" right="Outstanding $240.00" />
      </Card>
    </Section>
  );
}

const STEPS: BillingStep[] = [
  { icon: 'clock', text: 'Worked 1 h 10 min', detail: '9:00–10:10 AM' },
  { icon: 'arrow-r', text: 'Rounded up to 1 h 15 min', detail: '15-min increment' },
  { icon: 'arrow-r', text: 'Raised to 2.0 h', detail: '2-hour minimum' },
  { icon: 'dollar', text: 'Medical rate', value: '$60.00/h' },
  { icon: 'check', text: '2.0 h × $60.00', value: '$120.00', calc: true },
  { icon: 'car', text: 'Mileage: 12 mi round trip', detail: 'First 20 mi unpaid', value: '$0.00' },
];

function BillingSection() {
  return (
    <Section title="Billing breakdown">
      <Label>How this was billed · follows text size</Label>
      <Card>
        <BillingBreakdown steps={STEPS} total="$120.00" rulesDate="Nov 17, 2026" onViewRules={() => {}} />
      </Card>
      <Label>Forced vertical cards (≥ 130 % text)</Label>
      <Card>
        <BillingBreakdown steps={STEPS} total="$120.00" rulesDate="Nov 17, 2026" stacked />
      </Card>
    </Section>
  );
}

// ------------------------------------------------------------------ forms

function FormsSection() {
  const [cents, setCents] = useState<number | null>(1200);
  const [end, setEnd] = useState<number | null>(610);
  const [miles, setMiles] = useState<number | null>(125);
  const [date, setDate] = useState<string | null>('2026-11-17');
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'upcoming' | 'done'>('upcoming');
  const [kind, setKind] = useState('medical');
  const [on, setOn] = useState(true);
  const [rem, setRem] = useState(false);
  const [team, setTeam] = useState(2);
  const [wk, setWk] = useState(true);
  return (
    <Section title="Form controls">
      <MoneyField label="Amount" cents={cents} onChangeCents={setCents} />
      <TimeField label="Actual end" value={end} onChange={setEnd} state="focus" help="Focused" />
      <TimeField label="End" value={780} onChange={() => {}} error="End must be after start" />
      <TextField label="Location" optional leadingIcon="pin" placeholder="e.g. Downtown clinic" privacy />
      <TextField label="Note" optional multiline value={note} onChangeText={setNote} maxLength={200} showCount privacy placeholder="Anything the agency needs to know" />
      <MilesField label="Miles (round trip)" tenths={miles} onChangeTenths={setMiles} />
      <DateField label="Date" value={date} onChange={setDate} />
      <SelectField label="Agency or employer" value="Lakeside Interpreting" left={<AgencyDot color="blue" />} onPress={() => {}} />
      <TextField label="Disabled" value="Locked on sent invoice" state="disabled" />
      <Label>Segmented</Label>
      <Segmented
        options={[
          { value: 'upcoming', label: 'Upcoming' },
          { value: 'done', label: 'Already done' },
        ]}
        value={mode}
        onChange={setMode}
      />
      <Label>Assignment type</Label>
      <ChoiceChips
        options={['Medical', 'Legal', 'Educational', 'Community', 'VRI', 'Other'].map((l) => ({ value: l.toLowerCase(), label: l }))}
        value={kind}
        onChange={setKind}
      />
      <Label>Surcharge override</Label>
      <View style={styles.wrapChips}>
        <SurchargeChip label="After-hours" mode="Auto · Off" on={false} />
        <SurchargeChip label="Weekend / holiday" mode="Auto · On" on={wk} onPress={() => setWk(!wk)} />
        <SurchargeChip label="Short notice" mode="Set by you · On" on />
      </View>
      <Label>Switch · stepper</Label>
      <View style={styles.row}>
        <Switch value={on} onChange={setOn} accessibilityLabel="Demo switch" />
        <Switch value={false} onChange={() => {}} accessibilityLabel="Demo switch off" />
        <Txt color="inkMuted">Switch on / off</Txt>
      </View>
      <Stepper label="Team size" value={team} onChange={setTeam} min={1} max={6} format={(v) => `${v} interpreters`} />
      <ListGroup>
        <SwitchRow title="Overdue invoices" subtitle="The day after the due date" value={rem} onChange={setRem} />
        <ListRow title="Appearance" value="System" onPress={() => {}} />
      </ListGroup>
    </Section>
  );
}

// ------------------------------------------------------------------ sheet / dialog

function CompleteJobBody() {
  return (
    <View style={{ gap: 16 }}>
      <View style={styles.row2}>
        <TimeField label="Actual start" value={540} onChange={() => {}} style={{ flex: 1 }} />
        <TimeField label="Actual end" value={610} onChange={() => {}} style={{ flex: 1 }} />
      </View>
      <ButtonRow>
        <Button variant="secondary" size="sm" label="+15 min" onPress={() => {}} />
        <Button variant="secondary" size="sm" label="+30 min" onPress={() => {}} />
      </ButtonRow>
    </View>
  );
}

function CompleteJobFooter({ onDone }: { onDone?: () => void }) {
  return (
    <>
      <LiveTotal value="$120.00">
        1 h 10 min worked → <B>2.0 h billed</B>
        {'\n'}2-hour minimum
      </LiveTotal>
      <Button block icon="check" label="Complete" onPress={onDone} />
    </>
  );
}

function SheetSection() {
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [dialog, setDialog] = useState(false);
  return (
    <Section title="Bottom sheet">
      <Label>Static (S-04 Complete job)</Label>
      <SheetSurface
        title="Complete job"
        subtitle="Lakeside · Tue, Nov 17 · Booked 9:00–10:00 AM"
        onClose={() => {}}
        footer={
          <View style={{ paddingTop: 12, paddingHorizontal: 20, paddingBottom: 16, gap: 8 }}>
            <CompleteJobFooter />
          </View>
        }
      >
        <View style={{ paddingTop: 12, paddingHorizontal: 20, paddingBottom: 16 }}>
          <CompleteJobBody />
        </View>
      </SheetSurface>
      <Label>Live (Modal window — check apr= here)</Label>
      <SwitchRow title="Has changes (asks Discard changes?)" value={dirty} onChange={setDirty} />
      <ButtonRow>
        <Button variant="secondary" label="Open sheet" onPress={() => setOpen(true)} />
        <Button variant="secondary" label="Open dialog" onPress={() => setDialog(true)} />
      </ButtonRow>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        dirty={dirty}
        title="Complete job"
        subtitle="Lakeside · Tue, Nov 17 · Booked 9:00–10:00 AM"
        footer={
          <CompleteJobFooter
            onDone={() => {
              setOpen(false);
              showSnackbar({ message: 'Added to Lakeside invoice (Nov 16–29)', actions: [{ label: 'Undo', onPress: () => {} }, { label: 'View', onPress: () => {} }] });
            }}
          />
        }
      >
        <CompleteJobBody />
      </Sheet>
      <ConfirmDialog
        visible={dialog}
        title="Close LKS-100 with $120.00 unpaid?"
        body="It stays in reports as short-paid."
        confirmLabel="Close"
        destructive
        onCancel={() => setDialog(false)}
        onConfirm={() => setDialog(false)}
      />
    </Section>
  );
}

// ------------------------------------------------------------------ navigation

function NavigationSection() {
  const { colors } = useTheme();
  const tabs: [keyof typeof TAB_ICONS, string][] = [
    ['index', 'Today'],
    ['jobs', 'Jobs'],
    ['invoices', 'Invoices'],
    ['reports', 'Reports'],
    ['more', 'More'],
  ];
  return (
    <Section title="Navigation">
      <Label>Large title (tabs)</Label>
      <Card flush style={{ backgroundColor: colors.surface }}>
        <TitleBar title="Today" subtitle="Wednesday, Dec 2" />
      </Card>
      <Label>Pushed screen</Label>
      <Card flush style={{ backgroundColor: colors.surface }}>
        <NavBar title="Lakeside Interpreting" onBack={() => {}} right={<TextButton label="Save" onPress={() => {}} />} />
      </Card>
      <Label>Tab bar — 5 tabs</Label>
      <View style={[styles.tabbar, { backgroundColor: colors.surfaceRaised, borderTopColor: colors.line }]}>
        {tabs.map(([k, l], i) => (
          <View key={k} style={styles.tab}>
            <TabIcon name={TAB_ICONS[k]} focused={i === 0} />
            <Txt style={{ fontFamily: i === 0 ? 'IBMPlexSans_600SemiBold' : 'IBMPlexSans_500Medium', fontSize: 12, lineHeight: 16, color: i === 0 ? colors.brand : colors.inkMuted }}>{l}</Txt>
          </View>
        ))}
      </View>
      <Label>Floating “+ Job” (Today, Jobs)</Label>
      <View style={{ height: 72 }}>
        <Fab label={t('ui:nav.addJob')} accessibilityLabel={t('ui:nav.addJobA11y')} onPress={() => {}} bottom={8} />
      </View>
      <Label>Section header · list rows</Label>
      <SectionHeader title="Needs closing" count={<CountBadge count={2} />} actionLabel="See all" onAction={() => {}} />
      <ListGroup>
        <ListRow title="Agencies" subtitle="3 agencies · 1 W-2 employer" left={<Icon name="building" color={colors.inkMuted} />} onPress={() => {}} />
        <ListRow title="Business info" value="Jordan Lee" left={<Icon name="user" color={colors.inkMuted} />} onPress={() => {}} />
        <ListRow title="Delete all data" danger onPress={() => {}} />
      </ListGroup>
    </Section>
  );
}

// ------------------------------------------------------------------ feedback

function FeedbackSection() {
  return (
    <Section title="Feedback">
      <Label>Snackbar (5 s, Undo)</Label>
      <SnackbarCard message="Added to Lakeside invoice (Nov 16–29)" actions={[{ label: 'Undo', onPress: () => {} }, { label: 'View', onPress: () => {} }]} />
      <Button
        variant="secondary"
        label="Show snackbar"
        onPress={() => showSnackbar({ message: 'Job deleted', actions: [{ label: t('ui:snackbar.undo'), onPress: () => {} }] })}
      />
      <Label>Reminder card</Label>
      <Banner icon="cloud" title="Back up your data" detail="Last backup 34 days ago" actionLabel="Back up" onAction={() => {}} />
      <Banner icon="info" tone="warn" title="Sample data is loaded" actionLabel="Remove" onAction={() => {}} />
      <Label>Callouts</Label>
      <Callout tone="warn">Job #LKS-55821 already exists on Dec 2</Callout>
      <Callout tone="alert">
        <B>16 days overdue.</B> $637.50 was due Nov 16.
      </Callout>
      <Callout>On sent invoice LKS-100. Reopen the invoice to edit this job.</Callout>
      <Callout tone="brand">Terpbook uses each agency’s rules as of the job date.</Callout>
      <Label>Confirmation dialog</Label>
      <DialogCard
        title="Close LKS-100 with $120.00 unpaid?"
        body="It stays in reports as short-paid."
        confirmLabel="Close"
        destructive
        onCancel={() => {}}
        onConfirm={() => {}}
      />
      <Label>Empty state</Label>
      <Card>
        <EmptyState title="No jobs match these filters." actionLabel="Clear filters" onAction={() => {}} />
      </Card>
      <EmptyState icon="hand" title="Nothing scheduled today" body="Add your next job, or log one you already did." actionLabel="Add job" actionVariant="primary" onAction={() => {}} />
      <Label>Figures</Label>
      <View style={styles.row2}>
        <StatCard label="1099 received" value="$4,212.50" note="Since Jan 1" style={{ flex: 1 }} />
        <StatCard label="W-2 (est.)" value="$1,280.00" note="Before taxes" style={{ flex: 1 }} />
      </View>
      <ProgressBar parts={[0.62, 0.2]} accessibilityLabel="1099 62 percent, W-2 20 percent" />
      <Overline label="Services" />
      <Footnote />
    </Section>
  );
}

function IconsSection() {
  const { colors } = useTheme();
  return (
    <Section title="Icons">
      <View style={styles.wrap}>
        {(Object.keys(ICONS) as IconName[]).map((n) => (
          <View key={n} style={styles.iconCell}>
            <Icon name={n} color={colors.ink} />
            <Txt variant="caption" color="inkMuted" numberOfLines={1}>
              {n}
            </Txt>
          </View>
        ))}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  row2: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  wrapGap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  wrapChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  swatch: { width: 96, gap: 2 },
  swatchBox: { height: 40, borderRadius: 10, borderWidth: 1 },
  tabbar: { flexDirection: 'row', height: 64, borderTopWidth: 1, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  iconCell: { width: 72, alignItems: 'center', gap: 4 },
});
