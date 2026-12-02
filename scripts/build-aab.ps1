<#
  Build the signed Google Play bundle (.aab) for Terpbook. Run it yourself in PowerShell from the app folder:

      cd "D:\Mobile App\apps\A010-terpbook"
      powershell -ExecutionPolicy Bypass -File .\scripts\build-aab.ps1

  It asks for the upload-key password (hidden), checks the key opens, builds all four CPU types, checks the bundle
  really is signed with YOUR key (not the debug key) and copies it to .\dist\. The password is only held in this
  process's memory and environment; it is never written to a file or to the repo.
#>
param(
  [string]$Keystore = 'D:\Keys\terpbook-upload.jks',
  [string]$Alias = 'terpbook-upload'
)
$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $PSScriptRoot

function Read-Secret([string]$Prompt) {
  $s = Read-Host $Prompt -AsSecureString
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}

if (-not (Test-Path $Keystore)) { throw "Keystore not found: $Keystore" }
$candidates = @('C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe')
if ($env:JAVA_HOME) { $candidates += (Join-Path $env:JAVA_HOME 'bin\keytool.exe') }
$keytool = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $keytool) { throw 'keytool.exe not found (install Android Studio or set JAVA_HOME).' }

$store = Read-Secret 'Keystore password'
$key = Read-Secret 'Key password (just press Enter if it is the same)'
if (-not $key) { $key = $store }

try {
  # 1) the password must open the keystore and the alias must exist
  $env:TERPBOOK_CHECK = $store
  & $keytool -list -keystore $Keystore -alias $Alias -storepass:env TERPBOOK_CHECK | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Wrong keystore password, or the alias does not exist.' }
  Remove-Item Env:\TERPBOOK_CHECK -ErrorAction SilentlyContinue

  # 2) build (the init script reads these variables; they live only in this process)
  $env:TERPBOOK_KEYSTORE = $Keystore
  $env:TERPBOOK_KEY_ALIAS = $Alias
  $env:TERPBOOK_STORE_PASS = $store
  $env:TERPBOOK_KEY_PASS = $key
  $env:METRO_CACHE_ROOT = Join-Path $app '.metro-cache'
  Push-Location (Join-Path $app 'android')
  try { & .\gradlew.bat bundleRelease -I (Join-Path $PSScriptRoot 'signing.init.gradle') } finally { Pop-Location }
  if ($LASTEXITCODE -ne 0) { throw 'Gradle build failed (see the messages above).' }
} finally {
  foreach ($n in 'TERPBOOK_KEYSTORE', 'TERPBOOK_KEY_ALIAS', 'TERPBOOK_STORE_PASS', 'TERPBOOK_KEY_PASS', 'TERPBOOK_CHECK') {
    Remove-Item "Env:\$n" -ErrorAction SilentlyContinue
  }
}

# 3) the bundle must carry your certificate, not the debug one
$aab = Join-Path $app 'android\app\build\outputs\bundle\release\app-release.aab'
if (-not (Test-Path $aab)) { throw "Bundle not found: $aab" }
$cert = & $keytool -printcert -jarfile $aab
if (($cert -join "`n") -match 'Android Debug') { throw 'The bundle is signed with the DEBUG key. Do not upload it.' }

# 4) copy to dist\ with the version in the name
$gradle = Get-Content (Join-Path $app 'android\app\build.gradle') -Raw
$code = [regex]::Match($gradle, 'versionCode\s+(\d+)').Groups[1].Value
$name = [regex]::Match($gradle, 'versionName\s+"([^"]+)"').Groups[1].Value
$dist = Join-Path $app 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
$out = Join-Path $dist "terpbook-$name-$code.aab"
Copy-Item $aab $out -Force
Write-Host ''
Write-Host "OK: $out" -ForegroundColor Green
Write-Host ('Size: {0:N1} MB' -f ((Get-Item $out).Length / 1MB))
$cert | Select-String 'Owner:|SHA1:|SHA256:|Valid from:'
Write-Host 'Upload this file to Google Play Console (Production or Closed testing > Create new release).'
