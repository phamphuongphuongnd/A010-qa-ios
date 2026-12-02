/**
 * S-21 Reminders & holidays (mockup 15): four reminder switches (§6) — the first switch turned on asks for the
 * notification permission; refused → "Notifications are off in system settings" [Open settings]. Holidays of this
 * year (US federal, each with a switch, used by the Weekend / holiday surcharge) + "Add date" (sheet) for your own.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { db, useLive } from '@/db';
import { addHoliday, deleteHoliday, ensureFederalHolidays, listHolidays, setHolidayEnabled, usFederalHolidays } from '@/db/repos/holidays';
import { formatClock, formatDayDate } from '@/domain/time';
import { Section } from '@/features/invoices/components/InvoiceParts';
import { useToday } from '@/features/invoices/hooks';
import { t } from '@/i18n';
import {
  askNotificationPermission,
  notificationPermission,
  openNotificationSettings,
  readSwitches,
  refreshNotifications,
  writeReminders,
  type PermissionState,
} from '@/notifications';
import { Banner, Button, DateField, IconButton, ListGroup, ListRow, NavBar, Screen, Sheet, Switch, TextField, TimeField, Txt, haptics, showSnackbar } from '@/ui';

type Key = 'periodEnd' | 'overdue' | 'needsClosing' | 'backup';
const KEYS: readonly Key[] = ['periodEnd', 'overdue', 'needsClosing', 'backup'];

function usePermission(): [PermissionState | null, () => void] {
  const [state, setState] = useState<PermissionState | null>(null);
  const check = useCallback(() => {
    notificationPermission().then(setState, () => setState('undetermined'));
  }, []);
  useFocusEffect(check);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [check]);
  return [state, check];
}

export function RemindersScreen() {
  'use no memo';
  const today = useToday();
  const year = Number(today.slice(0, 4));
  useEffect(() => {
    try {
      ensureFederalHolidays(db, [year, year + 1]);
    } catch {
      // The list just shows what is there.
    }
  }, [year]);
  const switches = useLive(() => readSwitches(db), [], ['settings']);
  const holidays = useLive(() => listHolidays(db).filter((h) => h.date.startsWith(`${year}-`)), [year], ['holidays']);
  const federal = new Set(usFederalHolidays(year).map((h) => h.date));
  const [permission, recheck] = usePermission();
  const [adding, setAdding] = useState(false);

  const toggle = async (key: Key, on: boolean) => {
    haptics.tick();
    writeReminders(db, { [key]: on });
    if (on && permission !== 'granted') await askNotificationPermission();
    else await refreshNotifications();
    recheck();
  };
  const anyOn = KEYS.some((k) => switches[k]);

  return (
    <Screen header={<NavBar title={t('invoices:s21.title')} />}>
      {anyOn && permission === 'denied' ? (
        <Banner
          icon="bell"
          tone="warn"
          title={t('invoices:s21.deniedTitle')}
          detail={t('invoices:s21.deniedDetail')}
          actionLabel={t('invoices:s21.openSettings')}
          onAction={openNotificationSettings}
        />
      ) : anyOn && permission === 'undetermined' ? (
        <Banner
          icon="bell"
          title={t('invoices:s21.askTitle')}
          detail={t('invoices:s21.askDetail')}
          actionLabel={t('invoices:s21.allow')}
          onAction={() => askNotificationPermission().then(recheck)}
        />
      ) : null}

      <Section title={t('invoices:s21.reminders')}>
        <ListGroup>
          {KEYS.map((k) => (
            <ListRow
              key={k}
              title={t(`invoices:s21.${k}`)}
              subtitle={t(`invoices:s21.${k}Sub`)}
              value={k === 'needsClosing' && switches.needsClosing ? formatClock(switches.closeMinute) : undefined}
              right={<Switch value={switches[k]} accessibilityLabel={t(`invoices:s21.${k}`)} onChange={(v) => void toggle(k, v)} />}
            />
          ))}
        </ListGroup>
        {switches.needsClosing ? (
          <TimeField
            label={t('invoices:s21.closeAt')}
            value={switches.closeMinute}
            onChange={(m) => {
              writeReminders(db, { needsClosingMinute: m });
              void refreshNotifications();
            }}
          />
        ) : null}
      </Section>

      <Section title={t('invoices:s21.holidays', { year })}>
        <Txt variant="caption" color="inkMuted">
          {t('invoices:s21.holidaysHelp')}
        </Txt>
        <ListGroup>
          {holidays.map((h) => (
            <ListRow
              key={h.id}
              title={h.name}
              subtitle={formatDayDate(h.date)}
              accessibilityLabel={t('invoices:s21.holidayA11y', { name: h.name, date: formatDayDate(h.date) })}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  {!federal.has(h.date) ? (
                    <IconButton
                      icon="trash"
                      accessibilityLabel={t('invoices:s21.remove', { name: h.name })}
                      onPress={() => {
                        deleteHoliday(db, h.id);
                        showSnackbar({ message: t('invoices:s21.removed', { name: h.name }) });
                      }}
                    />
                  ) : null}
                  <Switch value={h.enabled} accessibilityLabel={h.name} onChange={(v) => setHolidayEnabled(db, h.id, v)} />
                </View>
              }
            />
          ))}
        </ListGroup>
        <Button variant="ghost" icon="plus" label={t('invoices:s21.addDate')} onPress={() => setAdding(true)} />
      </Section>

      {adding ? <AddHolidaySheet today={today} onClose={() => setAdding(false)} /> : null}
    </Screen>
  );
}

function AddHolidaySheet({ today, onClose }: { today: string; onClose: () => void }) {
  const [date, setDate] = useState(today);
  const [name, setName] = useState('');
  return (
    <Sheet
      visible
      onClose={onClose}
      dirty={name.trim() !== ''}
      title={t('invoices:s21.addTitle')}
      footer={
        <Button
          label={t('invoices:s21.add')}
          block
          disabled={!name.trim()}
          onPress={() => {
            addHoliday(db, date, name.trim());
            onClose();
          }}
        />
      }
    >
      <View style={{ gap: 16 }}>
        <DateField label={t('invoices:s21.date')} value={date} onChange={setDate} />
        <TextField label={t('invoices:s21.name')} value={name} onChangeText={setName} placeholder={t('invoices:s21.namePlaceholder')} maxLength={60} />
      </View>
    </Sheet>
  );
}
