/**
 * S-22 Backup & restore (mockup 15; flows from A008 S-22): "Last backup: Dec 1, 2026 · 0.4 MB · encrypted", "Back up
 * now" (password set the first time, typed twice), "Automatic backup" Off / Weekly into a folder (Google Drive /
 * iCloud Drive), the > 30-day reminder, "Restore from backup" (file → password → "This replaces all data on this
 * phone." [Cancel] [Replace]).
 */
import { usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  backupActions,
  backupErrorText,
  BackupError,
  formatBytes,
  MIN_PASSWORD_LENGTH,
  useBackupStatus,
  validateBackupPassword,
  type BackupStep,
  type MadeBackup,
  type OpenedBackup,
} from '@/backup';
import { formatLongDate } from '@/domain';
import { Button, Callout, ConfirmDialog, Footnote, haptics, ListGroup, ListRow, NavBar, Screen, SectionHeader, Segmented, Sheet, showSnackbar, TextField, Txt } from '@/ui';

type Pending = 'backup' | 'weekly';

export function BackupScreen() {
  const { t } = useTranslation('system');
  const status = useBackupStatus();
  const [busy, setBusy] = useState<null | BackupStep | 'saving'>(null);
  const [passwordFor, setPasswordFor] = useState<Pending | null>(null);
  const [shared, setShared] = useState<MadeBackup | null>(null);
  const [restoreFile, setRestoreFile] = useState<Uint8Array | null>(null);
  const [opened, setOpened] = useState<OpenedBackup | null>(null);
  // perf2: the work runs off the JS thread now, so Back would work mid-backup / mid-restore — held on purpose until
  // it finishes (the button shows the spinner; a restore must not be left half-way from another screen).
  usePreventRemove(busy != null, () => {});

  const run = async (what: Pending) => {
    if (!status.hasPassword) {
      setPasswordFor(what);
      return;
    }
    try {
      if (what === 'backup') {
        setBusy('packing');
        const r = await backupActions.backUpNow(setBusy);
        if (r.where === 'folder') {
          haptics.success();
          showSnackbar({ message: t('s22.savedToFolder') });
        } else if (r.where === 'shared') setShared(r.made);
        else showSnackbar({ message: t('s22.noShare') });
      } else {
        setBusy('saving');
        const r = await backupActions.setAutomatic('weekly');
        if (r === 'done') showSnackbar({ message: t('s22.weeklyOn') });
        else if (r === 'failed') showSnackbar({ message: t('s22.errors.folderGone') });
      }
    } catch (e) {
      showSnackbar({ message: backupErrorText(e) });
    } finally {
      setBusy(null);
    }
  };

  const pickRestore = async () => {
    try {
      const bytes = await backupActions.pickRestoreFile();
      if (bytes) setRestoreFile(bytes);
    } catch (e) {
      showSnackbar({ message: backupErrorText(e) });
    }
  };

  const replace = async () => {
    const o = opened;
    setOpened(null);
    if (!o) return;
    setBusy('restoring');
    try {
      await backupActions.restore(o);
      haptics.success();
      showSnackbar({ message: t('s22.restored') });
    } catch (e) {
      showSnackbar({ message: backupErrorText(e) });
    } finally {
      setBusy(null);
    }
  };

  const last = status.last;
  return (
    <>
      <Screen header={<NavBar title={t('s22.title')} />}>
        <View style={{ gap: 4 }}>
          <Txt variant="title" testID="last-backup">
            {last ? t('s22.last', { date: formatLongDate(last.at.slice(0, 10)) }) : t('s22.never')}
          </Txt>
          {last ? (
            <Txt variant="callout" color="inkMuted">
              {last.bytes != null ? t('s22.sizeEncrypted', { size: formatBytes(last.bytes) }) : t('s22.encrypted')}
            </Txt>
          ) : (
            <Txt variant="callout" color="inkMuted">
              {t('s22.neverHelp')}
            </Txt>
          )}
        </View>
        {status.reminder.due ? (
          <Callout tone="warn">{status.reminder.days != null ? t('s22.remindDays', { count: status.reminder.days }) : t('s22.remindNever')}</Callout>
        ) : null}
        {status.autoFailedAt && status.autoBackup === 'weekly' ? (
          <Callout tone="alert">{t('s22.autoFailed')}</Callout>
        ) : null}
        <Button
          label={busy && busy !== 'restoring' && busy !== 'saving' ? t(`s22.step.${busy}`) : t('s22.backUpNow')}
          icon="cloud"
          block
          loading={!!busy && busy !== 'restoring'}
          disabled={!!busy}
          onPress={() => run('backup')}
          testID="backup-now"
        />

        <View style={{ gap: 12 }}>
          <SectionHeader title={t('s22.automatic')} />
          <Segmented<'off' | 'weekly'>
            accessibilityLabel={t('s22.automatic')}
            options={[
              { value: 'off', label: t('s22.off') },
              { value: 'weekly', label: t('s22.weekly') },
            ]}
            value={status.autoBackup}
            onChange={(m) => {
              if (m === 'off') backupActions.setAutomatic('off');
              else run('weekly');
            }}
          />
          {status.folderLabel ? (
            <ListGroup>
              <ListRow
                title={t('s22.folder')}
                value={status.folderLabel}
                chevron
                onPress={async () => {
                  if (await backupActions.changeFolder()) showSnackbar({ message: t('s22.folderChanged') });
                }}
              />
            </ListGroup>
          ) : null}
          <Footnote>{t('s22.folderHelp')}</Footnote>
          <Footnote>{t('s22.passwordHelp')}</Footnote>
        </View>

        <Button variant="secondary" icon="refresh" block label={t('s22.restore')} loading={busy === 'restoring'} disabled={!!busy} onPress={pickRestore} testID="restore" />
      </Screen>

      <NewPasswordSheet
        visible={passwordFor != null}
        onClose={() => setPasswordFor(null)}
        onSet={async (password) => {
          const what = passwordFor;
          await backupActions.setPassword(password);
          setPasswordFor(null);
          // The status hook re-reads after the write; run with the password now set.
          if (what === 'backup') {
            setBusy('packing');
            try {
              const r = await backupActions.backUpNow(setBusy);
              if (r.where === 'folder') showSnackbar({ message: t('s22.savedToFolder') });
              else if (r.where === 'shared') setShared(r.made);
              else showSnackbar({ message: t('s22.noShare') });
            } catch (e) {
              showSnackbar({ message: backupErrorText(e) });
            } finally {
              setBusy(null);
            }
          } else if (what === 'weekly') {
            const r = await backupActions.setAutomatic('weekly');
            if (r === 'done') showSnackbar({ message: t('s22.weeklyOn') });
          }
        }}
      />
      <OpenPasswordSheet
        file={restoreFile}
        onClose={() => setRestoreFile(null)}
        onOpened={(o) => {
          setRestoreFile(null);
          setOpened(o);
        }}
      />
      <ConfirmDialog
        visible={!!shared}
        title={t('s22.sharedTitle')}
        body={t('s22.sharedBody')}
        cancelLabel={t('s22.notSaved')}
        confirmLabel={t('s22.saved')}
        onCancel={() => setShared(null)}
        onConfirm={async () => {
          const m = shared;
          setShared(null);
          if (m) await backupActions.confirmShared(m);
          showSnackbar({ message: t('s22.recorded') });
        }}
      />
      <ConfirmDialog
        visible={!!opened}
        title={t('s22.replaceTitle')}
        body={
          opened
            ? t('s22.replaceBody', {
                date: formatLongDate(opened.createdAt.slice(0, 10)),
                agencies: opened.counts.agencies,
                jobs: opened.counts.jobs,
              })
            : ''
        }
        confirmLabel={t('s22.replace')}
        destructive
        onCancel={() => setOpened(null)}
        onConfirm={replace}
      />
    </>
  );
}

/** First backup: the password typed twice (A008 B-67 / B-72: fresh fields each time, errors cleared on typing). */
function NewPasswordSheet({ visible, onClose, onSet }: { visible: boolean; onClose: () => void; onSet: (password: string) => Promise<void> }) {
  const { t } = useTranslation('system');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(visible);
  if (shown !== visible) {
    setShown(visible);
    if (visible) {
      setP1('');
      setP2('');
      setError(null);
    }
  }
  const submit = async () => {
    const e = validateBackupPassword(p1, p2);
    if (e) {
      setError(e === 'short' ? t('s22.pw.short', { min: MIN_PASSWORD_LENGTH }) : t('s22.pw.mismatch'));
      return;
    }
    setBusy(true);
    try {
      await onSet(p1);
    } catch (err) {
      setError(backupErrorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      visible={visible}
      onClose={busy ? () => {} : onClose}
      title={t('s22.pw.title')}
      subtitle={t('s22.pw.subtitle')}
      dirty={!!(p1 || p2)}
      footer={<Button label={t('s22.pw.set')} block loading={busy} onPress={submit} testID="pw-set" />}
    >
      <View style={{ gap: 16 }}>
        <PasswordField label={t('s22.pw.password')} value={p1} onChange={(v) => (setP1(v), setError(null))} testID="pw-1" />
        <PasswordField label={t('s22.pw.again')} value={p2} onChange={(v) => (setP2(v), setError(null))} error={error} testID="pw-2" />
        <Callout tone="warn">{t('s22.pw.warning')}</Callout>
      </View>
    </Sheet>
  );
}

/** Restore step 2: the file's password; a wrong one stays in the sheet with the error. */
function OpenPasswordSheet({ file, onClose, onOpened }: { file: Uint8Array | null; onClose: () => void; onOpened: (o: OpenedBackup) => void }) {
  const { t } = useTranslation('system');
  const [pw, setPw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<BackupStep | null>(null);
  const [shownFile, setShownFile] = useState<Uint8Array | null>(file);
  if (shownFile !== file) {
    setShownFile(file);
    if (file) {
      setPw('');
      setError(null);
    }
  }
  const submit = async () => {
    if (!file) return;
    setStep('deriving');
    try {
      onOpened(await backupActions.open(file, pw, setStep));
    } catch (e) {
      setError(e instanceof BackupError && e.code === 'wrong_password' ? t('s22.errors.wrongPassword') : backupErrorText(e));
    } finally {
      setStep(null);
    }
  };
  return (
    <Sheet
      visible={!!file}
      onClose={step ? () => {} : onClose}
      title={t('s22.openTitle')}
      subtitle={t('s22.openSubtitle')}
      footer={<Button label={step ? t(`s22.step.${step}`) : t('s22.open')} block loading={!!step} disabled={!pw} onPress={submit} testID="restore-open" />}
    >
      <PasswordField label={t('s22.pw.password')} value={pw} onChange={(v) => (setPw(v), setError(null))} error={error} testID="restore-pw" />
    </Sheet>
  );
}

function PasswordField({ label, value, onChange, error, testID }: { label: string; value: string; onChange: (v: string) => void; error?: string | null; testID?: string }) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChange}
      error={error ?? null}
      secureTextEntry
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="off"
      textContentType="none"
      testID={testID}
    />
  );
}
