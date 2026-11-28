# Builds an installable release APK: mobile\android\app\build\outputs\apk\release\app-release.apk
# Usage (from the mobile folder):  powershell -ExecutionPolicy Bypass -File .\scripts\build-android.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
. (Join-Path $PSScriptRoot 'env.ps1')
$env:NODE_ENV = $null

if (-not (Test-Path 'android')) { npx expo prebuild --platform android --no-install }
Push-Location android
try {
  .\gradlew.bat assembleRelease --no-daemon
} finally { Pop-Location }
$apk = 'android\app\build\outputs\apk\release\app-release.apk'
if (Test-Path $apk) { Copy-Item $apk 'draw-as-code.apk' -Force; Write-Host "APK ready: $(Resolve-Path 'draw-as-code.apk')" }
