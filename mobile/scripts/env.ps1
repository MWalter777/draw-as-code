# Build environment for the Android app (Windows). Dot-source it:  . .\scripts\env.ps1
# Uses Android Studio's bundled Java, the Android SDK, and a portable Node 22
# (Expo SDK 58 needs Node >= 22.13; your global Node is left untouched).

$node = Join-Path $env:LOCALAPPDATA 'draw-as-code-tools\node-v22.23.5-win-x64'
$jbr = 'C:\Program Files\Android\Android Studio\jbr'
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'

if (-not (Test-Path (Join-Path $node 'node.exe'))) { Write-Warning "Portable Node 22 not found at $node (see mobile/README.md)." }
if (-not (Test-Path $jbr)) { Write-Warning "Android Studio JBR not found at $jbr; set JAVA_HOME yourself." } else { $env:JAVA_HOME = $jbr }
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:PATH = "$node;$jbr\bin;$sdk\platform-tools;$sdk\emulator;$env:PATH"
$env:NODE_ENV = 'production'
Write-Host "node $(node --version) · JAVA_HOME=$env:JAVA_HOME · ANDROID_HOME=$env:ANDROID_HOME"
