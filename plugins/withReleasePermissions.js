/**
 * Release-only manifest overrides (android/app/src/release/AndroidManifest.xml has the highest merge priority).
 *
 * Terpbook is offline: no server, no account, no ads, no analytics, no crash reporting. Job and invoice data never
 * leave the phone except through the system share sheet / mail composer (invoice PDF, CSV) and the backup file the
 * interpreter writes to a folder they picked (Android SAF → the Drive app's document provider uploads it; Terpbook
 * itself needs no INTERNET).
 *
 * Debug / dev-client builds keep INTERNET (Metro) and SYSTEM_ALERT_WINDOW (dev menu), so the removals below happen in
 * the release manifest only. Permissions no build ever needs (camera, biometrics, storage, location…) are in app.json
 * `android.blockedPermissions`.
 *
 * Kept on purpose:
 * - ACCESS_NETWORK_STATE — expo-background-task schedules WorkManager with NetworkType.CONNECTED and JobScheduler
 *   throws SecurityException without it (Android 9+) → automatic weekly backup (fact expo-native-v2-gotchas).
 * - POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, VIBRATE, WAKE_LOCK — local reminders (period ended, overdue, close
 *   today's jobs, backup); expo-notifications reschedules after a reboot.
 * Removed in release besides the list below: FOREGROUND_SERVICE (A008 B-104, no foreground service).
 * Re-run `aapt2 dump permissions` on the store build before Play Data safety.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const REMOVE = [
  // Network: the app never goes online. Dev builds need it for Metro.
  'android.permission.INTERNET',
  'android.permission.ACCESS_WIFI_STATE',
  // Dev menu overlay.
  'android.permission.SYSTEM_ALERT_WINDOW',
  // B-104: WorkManager (work-runtime, via expo-background-task) declares it for SystemForegroundService, used only by
  // workers that call setForeground(). The weekly backup worker never does, and Terpbook has no foreground service —
  // without it Play asks no foreground-service type declaration (Android 14+).
  'android.permission.FOREGROUND_SERVICE',
  // Push (FCM) and Play install referrer — local notifications only, no attribution.
  'com.google.android.c2dm.permission.RECEIVE',
  'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
  'com.google.android.gms.permission.AD_ID',
  // Launcher badge permissions (ShortcutBadger, pulled in by expo-notifications). The app sets no icon badge.
  'android.permission.READ_APP_BADGE',
  'com.sec.android.provider.badge.permission.READ',
  'com.sec.android.provider.badge.permission.WRITE',
  'com.htc.launcher.permission.READ_SETTINGS',
  'com.htc.launcher.permission.UPDATE_SHORTCUT',
  'com.sonyericsson.home.permission.BROADCAST_BADGE',
  'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
  'com.anddoes.launcher.permission.UPDATE_COUNT',
  'com.majeur.launcher.permission.UPDATE_BADGE',
  'com.huawei.android.launcher.permission.CHANGE_BADGE',
  'com.huawei.android.launcher.permission.READ_SETTINGS',
  'com.huawei.android.launcher.permission.WRITE_SETTINGS',
  'com.oppo.launcher.permission.READ_SETTINGS',
  'com.oppo.launcher.permission.WRITE_SETTINGS',
  'me.everything.badger.permission.BADGE_COUNT_READ',
  'me.everything.badger.permission.BADGE_COUNT_WRITE',
];

const releaseManifest = () =>
  [
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android"',
    '    xmlns:tools="http://schemas.android.com/tools">',
    ...REMOVE.map((p) => `    <uses-permission android:name="${p}" tools:node="remove"/>`),
    '</manifest>',
    '',
  ].join('\n');

function withReleasePermissions(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'release');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), releaseManifest());
      return cfg;
    },
  ]);
}

module.exports = withReleasePermissions;
module.exports.REMOVE = REMOVE;
module.exports.releaseManifest = releaseManifest;
