#!/usr/bin/env bash
# A010 Terpbook iOS QA: one lane = one booted simulator, fresh install, one appearance + Dynamic Type size, the whole
# Maestro suite qa/maestro, then evidence: screenshots (jpg), junit, app log, crash reports and a check Maestro
# cannot do (B-FILE: the backup file really landed in "On My iPhone" through the chosen folder).
# Exit code: 0 only when every flow passed, no crash report, junit present. Anything else = 1 (the workflow goes red;
# A008 27/11 lesson: a lane that always exits 0 hides 16/16 failed flows behind a green job).
# Usage: run-ios.sh <lane> <udid> <appearance light|dark> <content_size> <app_path> <out_root> [flows]
set -u
LANE=$1 UDID=$2 APPEARANCE=$3 CONTENT_SIZE=$4 APP=$5 OUT_ROOT=$6 FLOWS=${7:-}
REPO=$(cd "$(dirname "$0")/../.." && pwd)
SUITE="$REPO/qa/maestro"
BUNDLE=com.mandaglobalvn.terpbook
PROC=Terpbook
OUT="$OUT_ROOT/$LANE"
TIMEOUT=${LANE_TIMEOUT:-3000}
mkdir -p "$OUT/shots" "$OUT/crash" "$OUT/raw"
log() { echo "[$LANE $(date +%H:%M:%S)] $*" >&2; }

# FLOWS="05,07" → only those numbered flows (+ 01, which loads the sample every later flow needs).
if [ -n "$FLOWS" ]; then
  T="${TMPDIR:-/tmp}/qa-suite-$LANE"
  rm -rf "$T"; cp -R "$SUITE" "$T"
  python3 - "$T" "$FLOWS" <<'PY' >&2
import os, re, sys
d, want = sys.argv[1], ['01'] + [x.strip() for x in sys.argv[2].split(',') if x.strip()]
keep = []
for f in sorted(os.listdir(d)):
    m = re.match(r'^(\d\d)_.*\.yaml$', f)
    if not m:
        continue
    if m.group(1) in want:
        keep.append(f[:-5])
    else:
        os.remove(os.path.join(d, f))
cfg = os.path.join(d, 'config.yaml')
head = open(cfg, encoding='utf-8').read().partition('  flowsOrder:')[0]
open(cfg, 'w', encoding='utf-8').write(head + '  flowsOrder:\n' + ''.join(f'    - {k}\n' for k in keep))
print('targeted suite:', ' '.join(keep))
PY
  SUITE="$T"
fi

xcrun simctl terminate "$UDID" "$BUNDLE" >/dev/null 2>&1
xcrun simctl uninstall "$UDID" "$BUNDLE" >/dev/null 2>&1
xcrun simctl install "$UDID" "$APP" || log "install failed"
xcrun simctl spawn "$UDID" defaults write -g AppleLocale en_US
xcrun simctl spawn "$UDID" defaults write -g AppleLanguages '("en-US")'
# The first keyboard of a fresh simulator shows the "slide to type" tip over the keys (seen in flow 03 on Pro Max);
# typed text can be lost under it. Mark it as already shown.
xcrun simctl spawn "$UDID" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
xcrun simctl spawn "$UDID" defaults write com.apple.Preferences DidShowContinuousPathIntroduction -bool true
xcrun simctl ui "$UDID" appearance "$APPEARANCE"
xcrun simctl ui "$UDID" content_size "$CONTENT_SIZE"

# "On My iPhone" (File Provider local storage): emptied, so the check below only sees this run's backups.
FP=$(xcrun simctl get_app_container "$UDID" com.apple.FileProvider.LocalStorage groups 2>/dev/null | awk '/group.com.apple.FileProvider.LocalStorage/ {print $2}')
if [ -z "$FP" ]; then
  META=$(grep -l "group.com.apple.FileProvider.LocalStorage" \
    "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data/Containers/Shared/AppGroup"/*/.com.apple.mobile_container_manager.metadata.plist 2>/dev/null | head -1)
  [ -n "$META" ] && FP=$(dirname "$META")
fi
FPS="${FP:+$FP/File Provider Storage}"
if [ -n "$FPS" ]; then
  mkdir -p "$FPS"
  find "$FPS" -mindepth 1 -maxdepth 1 -exec rm -rf {} + 2>/dev/null
fi
log "appearance=$APPEARANCE size=$CONTENT_SIZE onMyIphone='${FPS:-not found}' simclock=$(xcrun simctl spawn "$UDID" date '+%a %b %d %H:%M %Z')"

MARKER="$OUT/raw/.marker"
touch "$MARKER"
LOG_START=$(date '+%Y-%m-%d %H:%M:%S')
T0=$(date +%s)
(
  cd "$OUT/raw" || exit 99
  perl -e 'alarm shift; exec @ARGV' "$TIMEOUT" \
    maestro --device "$UDID" test "$SUITE" \
    --format junit --output "$OUT/junit.xml" --debug-output "$OUT/debug" --test-output-dir "$OUT/maestro-out" \
    -e "LANE=$LANE" > "$OUT/maestro.log" 2>&1
)
CODE=$?
SECS=$(( $(date +%s) - T0 ))
log "maestro exit $CODE after ${SECS}s"

# Screenshots (Maestro writes them to the cwd and its test-output dir) → small jpgs.
find "$OUT/raw" "$OUT/maestro-out" "$OUT/debug" -newer "$MARKER" -name '*.png' 2>/dev/null | while read -r f; do
  base=$(basename "$f" .png)
  sips -s format jpeg -s formatOptions 70 -Z 1400 "$f" --out "$OUT/shots/$base.jpg" >/dev/null 2>&1 && rm -f "$f"
done

# App log + crash reports.
xcrun simctl spawn "$UDID" log show --style compact --start "$LOG_START" \
  --predicate "process == \"$PROC\" AND (messageType == error OR messageType == fault OR subsystem == \"com.facebook.react.log\")" \
  > "$OUT/app.log" 2>/dev/null || true
find "$HOME/Library/Logs/DiagnosticReports" -newer "$MARKER" \( -name "$PROC*" -o -name '*.ips' \) 2>/dev/null \
  | xargs -I{} grep -l "$PROC" {} 2>/dev/null | xargs -I{} cp {} "$OUT/crash/" 2>/dev/null || true

# B-FILE: weekly backup into the chosen "On My iPhone" folder (flow 14) wrote a real Terpbook backup file there.
{
  if [ -n "$FPS" ]; then
    N=$(find "$FPS" -name 'Terpbook-backup-*.terpbook' 2>/dev/null | wc -l | tr -d ' ')
    echo "BFILE backups_in_folder=$N"
    find "$FPS" -name 'Terpbook-backup-*' -exec ls -la {} \; 2>/dev/null | sed 's/^/  /'
  else
    echo "BFILE folder_storage_not_found"
  fi
  DATA=$(xcrun simctl get_app_container "$UDID" "$BUNDLE" data 2>/dev/null)
  echo "app Documents:"
  ls -la "$DATA/Documents" 2>/dev/null | sed 's/^/  /'
} > "$OUT/files.txt"

python3 - "$OUT" "$LANE" "$APPEARANCE" "$CONTENT_SIZE" "$SECS" "$CODE" <<'PY'
import json, os, sys, xml.etree.ElementTree as ET
out, lane, app, size, secs, code = sys.argv[1:7]
flows = []
try:
    for tc in ET.parse(os.path.join(out, 'junit.xml')).getroot().iter('testcase'):
        bad = tc.find('failure') if tc.find('failure') is not None else tc.find('error')
        flows.append({'flow': tc.get('name'), 'ok': bad is None, 'secs': tc.get('time'),
                      'why': (bad.get('message') or bad.text or '')[:300] if bad is not None else ''})
except Exception as e:
    flows.append({'flow': 'junit', 'ok': False, 'secs': None, 'why': f'no junit: {e}'})
files = open(os.path.join(out, 'files.txt')).read().split('\n')
crashes = os.listdir(os.path.join(out, 'crash'))
failed = [f['flow'] for f in flows if not f['ok']]
res = {'lane': lane, 'appearance': app, 'content_size': size, 'seconds': int(secs), 'maestro_exit': int(code),
       'flows': flows, 'failed': failed, 'bfile': [l for l in files if l.startswith('BFILE')], 'crashes': crashes,
       'ok': not failed and not crashes and bool(flows)}
json.dump(res, open(os.path.join(out, 'result.json'), 'w'), indent=1)
print(f'## Lane {lane} ({app}, {size}) — {secs}s, maestro exit {code}')
for f in flows:
    print(f"- {'✅' if f['ok'] else '❌'} {f['flow']} {f['secs'] or ''}s {f['why'][:160]}")
for l in res['bfile']:
    print(f'- {l}')
print(f"- crashes: {len(crashes)}")
print(f"- lane {'PASSED' if res['ok'] else 'FAILED'}: {len(flows) - len(failed)}/{len(flows)} flows")
sys.exit(0 if res['ok'] else 1)
PY
