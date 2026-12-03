/**
 * B-05: changing the phone's text size or display size while the app is open recreated MainActivity, so the app came
 * back on Today and lost the screen (and any half-typed form). The activity now handles `fontScale` and `density`
 * itself: React Native already re-reads the metrics on a configuration change and re-lays-out the same screens
 * (useWindowDimensions). Android only — iOS has no such restart.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const WANTED = ['fontScale', 'density'];

function addConfigChanges(value) {
  const have = (value ?? '').split('|').filter(Boolean);
  for (const w of WANTED) if (!have.includes(w)) have.push(w);
  return have.join('|');
}

module.exports = (config) =>
  withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    const main = app?.activity?.find((a) => a.$['android:name'] === '.MainActivity');
    if (!main) throw new Error('withConfigChanges: .MainActivity not found in the manifest');
    main.$['android:configChanges'] = addConfigChanges(main.$['android:configChanges']);
    return cfg;
  });
module.exports.addConfigChanges = addConfigChanges;
