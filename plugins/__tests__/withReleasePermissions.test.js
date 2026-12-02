/* Release manifest: no network, overlay or push permissions; what background backup and reminders need stays. */
const { REMOVE, releaseManifest } = require('../withReleasePermissions');

describe('withReleasePermissions', () => {
  it('removes network, overlay and push permissions from release', () => {
    for (const p of [
      'android.permission.INTERNET',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'com.google.android.c2dm.permission.RECEIVE',
      'com.google.android.gms.permission.AD_ID',
    ]) {
      expect(REMOVE).toContain(p);
      expect(releaseManifest()).toContain(`<uses-permission android:name="${p}" tools:node="remove"/>`);
    }
  });

  it('keeps what background backup and reminders need', () => {
    for (const p of [
      'android.permission.ACCESS_NETWORK_STATE',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.RECEIVE_BOOT_COMPLETED',
    ]) {
      expect(REMOVE).not.toContain(p);
    }
  });

  it('no foreground service permission, no camera feature, no storage write', () => {
    expect(REMOVE).toContain('android.permission.FOREGROUND_SERVICE');
    expect(releaseManifest()).not.toContain('android.hardware.camera');
    expect(releaseManifest()).not.toContain('WRITE_EXTERNAL_STORAGE');
  });
});
