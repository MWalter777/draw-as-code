# draw-as-code: mobile app (React Native / Expo)

The Android (and iOS-ready) version of the studio, without the landing page. It reuses the
web app's platform-neutral core from `../src` (DSL parser and serializer, model, auto-layout,
SVG renderer, flow timeline, templates, element docs, i18n and legal texts), so a diagram looks
and behaves the same on the phone, in the browser and in exports.

## What it does

- **First run**: pick English or Spanish, read and accept the Terms of use and Privacy policy
  (asked again whenever the legal texts change).
- **My diagrams**: create, open, delete (long-press or the bin), open a share link
  (paste it, or tap a `drawascode://` link anywhere on the phone).
- **Templates**: all 34 templates by category, with live thumbnails; tapping one saves a copy.
- **Editor**
  - Pinch to zoom, drag to pan, double-tap or **⤢** to fit.
  - **Play** the flows: packets travel the arrows, captions narrate each step, node comments
    pop up when the data reaches a node, **◎ follow** moves the camera with the data,
    previous / next step, speed, and a flow picker.
  - Tap a node: what it is, what it is for, how to use it, examples; edit its label and comment;
    delete it.
  - **+** adds an element (41 types by category), **⟶** connects two elements.
  - **Code** tab: the diagram as text. Valid code is applied live, keeping positions; problems are
    listed with line numbers.
  - Undo, rename, and share as text or as a link (the diagram travels inside the link).
- **Settings**: language (EN/ES), theme (system/light/dark), Terms, Privacy, delete all data,
  and About.

## Security and privacy

- Diagrams are stored only on the device (AsyncStorage). `android.allowBackup` is `false`,
  so they are not copied to cloud backups.
- No accounts, analytics, ads or network calls: the app never contacts a server. Share links
  are generated on the device.
- Release builds block cleartext traffic (Android default), and `app.json` blocks the
  storage, camera, microphone and overlay permissions.
- Shared links are parsed by the same validating parser as the web app. Malformed links are
  rejected.

## Requirements (Windows)

- Android Studio, with the Android SDK at `%LOCALAPPDATA%\Android\Sdk` and its bundled Java (JBR).
- **Node 22.13 or newer** (Expo SDK 58). A portable Node 22 is used for builds so your global
  Node stays as it is: download `node-v22.x-win-x64.zip` from nodejs.org and unzip it into
  `%LOCALAPPDATA%\draw-as-code-tools\` (the path is set in `scripts/env.ps1`).

## Build an installable APK

```powershell
cd mobile
npm install
powershell -ExecutionPolicy Bypass -File .\scripts\build-android.ps1
```

The APK is copied to `mobile\draw-as-code.apk`. Install it on a phone or emulator with
`adb install -r draw-as-code.apk`, or copy it to the phone and open it (allow "install unknown
apps"). The release build is signed with the debug key, which is fine for testing. For Google
Play, create an upload keystore and configure signing, or use `eas build`.

To build for one architecture only (faster), add `-PreactNativeArchitectures=x86_64` (emulator)
or `arm64-v8a` (most phones) to the gradle command in the script.

## Develop

```powershell
cd mobile
. .\scripts\env.ps1
npx expo run:android      # builds a debug app, installs it, starts Metro with fast refresh
npx tsc --noEmit          # type-check (also checks the shared ../src code it uses)
```

`metro.config.js` adds `../src` to Metro's watched folders and resolves all packages from
`mobile/node_modules`. Keep the shared folders free of React DOM and browser APIs; the web test
`tests/nodes-docs.test.ts` enforces this.

## Languages

UI strings come from `../src/i18n` (`en.ts`, `es.ts`). Element names and docs come from
`content-es.ts`, and the legal texts from `legal.ts`. To add a language, add a dictionary and
register it in `LOCALES`. TypeScript reports every missing key.

## Configuration

`app.json` › `expo.extra.webUrl`: if you deploy the web app, set its URL (for example
`https://diagrams.example.com`). "Share link" then produces web links that open in any browser.
When it is empty, links use the app's own `drawascode://open#share=…` scheme.
