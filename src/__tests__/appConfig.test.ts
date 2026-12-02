/**
 * Store promises of product.md §10 and APP.md checked on the config and source (lessons A008 / A007):
 * offline, no ads / analytics / crash reporting, no camera / location / storage permission, Android Auto Backup off,
 * own Metro cache (a shared cache once shipped another app's SQL), bundle id fixed.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '../..');
const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')).expo;
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const metro = fs.readFileSync(path.join(ROOT, 'metro.config.js'), 'utf8');

function sourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' || e.name === 'testing' ? [] : sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}
const SOURCES = [...sourceFiles(path.join(ROOT, 'src')), ...sourceFiles(path.join(ROOT, 'app'))];
const rel = (p: string) => path.relative(ROOT, p).replace(/\\/g, '/');

describe('app config (product.md §10, APP.md)', () => {
  it('is Terpbook 1.0.0 with the fixed bundle id and scheme', () => {
    expect(app.name).toBe('Terpbook');
    expect(app.version).toBe('1.0.0');
    expect(app.scheme).toBe('terpbook');
    expect(app.ios.bundleIdentifier).toBe('com.mandaglobalvn.terpbook');
    expect(app.android.package).toBe('com.mandaglobalvn.terpbook');
    expect(app.userInterfaceStyle).toBe('automatic');
  });

  it('Android: Auto Backup off; no camera, biometrics, location, storage, contacts or billing permission', () => {
    expect(app.android.allowBackup).toBe(false);
    const blocked: string[] = app.android.blockedPermissions;
    for (const p of [
      'android.permission.CAMERA',
      'android.permission.USE_BIOMETRIC',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_CONTACTS',
      'android.permission.RECORD_AUDIO',
      'com.android.vending.BILLING',
    ])
      expect(blocked).toContain(p);
  });

  it('Metro keeps its transform cache inside the project (A008 "no such table")', () => {
    expect(metro).toContain("config.cacheStores = [new FileStore({ root: path.join(__dirname, '.metro-cache') })];");
  });
});

describe('offline, no ads, no tracking (APP.md, §10 Data safety)', () => {
  it('ships no ad, analytics, crash-report, auth, payment or network SDK', () => {
    const deps = Object.keys(pkg.dependencies);
    const banned =
      /sentry|bugsnag|crashlytics|firebase|analytics|amplitude|mixpanel|segment|admob|ads|appsflyer|branch|axios|apollo|supabase|auth0|revenuecat|purchases|iap|stripe/i;
    expect(deps.filter((d) => banned.test(d))).toEqual([]);
  });

  it('source never calls the network', () => {
    const hits = SOURCES.filter((f) => /\bfetch\(|XMLHttpRequest|new WebSocket|EventSource/.test(fs.readFileSync(f, 'utf8'))).map(
      rel,
    );
    expect(hits).toEqual([]);
  });
});
