# KURO Android friend alpha: signed APK

This guide is for sharing a KURO Android alpha directly with a small group of friends. It produces a signed APK; it does not publish the app to Google Play. A signed APK can be updated in place only by a build signed with the same key, so protect and back up that key.

## 1. Decide what you are asking testers to test

Before sharing the APK:

- Choose which features and providers are in scope. Somtoday sign-in/callback behavior still needs repeatable real-device verification and confirmation of the callback/client registration conditions. Zermelo behavior is based on community-derived API details and also needs real-portal verification. Treat unverified connections as experimental; do not promise they will work for every school.
- Be clear that Zermelo homework, cloud sync, Wear OS delivery, and provider-independent school discovery are not included.
- Tell testers to use their own accounts and to report the device model, Android version, provider, action taken, and sanitized error message. Never ask them to send passwords, linking codes, OAuth codes, access tokens, or refresh tokens.
- Explain the app's data handling accurately. Provider credentials are held by Android native code, but the local timetable cache is app-private and **not encrypted**. Ask testers to use a device they control and avoid sharing screenshots that reveal private timetable details.
- Prepare a simple feedback channel and explain that this is prerelease software, data may be lost, and bugs are expected. Do not promise support or availability.

## 2. Add the KURO launcher icon

The Figma design source is in [`media/brand/figma logo design`](../../media/brand/figma%20logo%20design/). Its prototype defines the mark and a black rounded-square/white-mark app-icon treatment; the prototype itself is not Android launcher artwork.

1. In Figma, export the app-icon design as a square 1024 × 1024 PNG. Keep the important mark inside the center safe area so Android launcher masks do not crop it. Use a solid background with sufficient contrast.
2. In Android Studio, open the project (`npm.cmd run android:open`). In the Project view, right-click `android/app/src/main/res` and choose **New → Image Asset**.
3. Choose **Launcher Icons (Adaptive and Legacy)**. Use the exported image as the foreground, choose the intended background color, and preview the circle, squircle, and rounded-square masks. If the installed Android Studio version offers a monochrome layer, provide a one-color mark for themed icons.
4. Generate the assets in the app's `res` directory. Confirm Android Studio creates the launcher icon resources and that the manifest/application uses the generated icon. Install a debug build and inspect the icon in the launcher before moving on.

Do not copy the separate Figma prototype application or its dependencies into KURO.

## 3. Create and safeguard the release key

Use the same signing key for every alpha update. Store the key outside the repository and keep a second backup in a secure location. If the key or its password is lost, you cannot create an in-place update for testers who already installed this APK.

1. Open PowerShell and create a private directory in your Windows user profile:

   ```powershell
   New-Item -ItemType Directory -Force "$env:USERPROFILE\kuro-signing"
   ```

2. Confirm `keytool` is available:

   ```powershell
   keytool -help
   ```

   If PowerShell says the command was not found, use the `keytool.exe` inside your installed JDK's `bin` folder. Android Studio's JDK is also available under its `jbr\bin` folder.

3. Generate the key:

   ```powershell
   keytool -genkeypair -v `
     -keystore "$env:USERPROFILE\kuro-signing\kuro-upload-key.p12" `
     -storetype PKCS12 `
     -alias kuro-upload `
     -keyalg RSA `
     -keysize 4096 `
     -validity 10000 `
     -dname "CN=KURO Alpha, O=KURO, C=NL"
   ```

   Keytool prompts for a keystore password and key password. For PKCS12, use the same strong password for both. Enter it directly at the prompt; do not add it to the command. Keep the password in a password manager. The `kuro-upload-key.p12` file is the signing key, not the APK.

4. Back up both the `.p12` file and its password securely. Do not put either in Git, send them to testers, or attach them to bug reports.

## 4. Configure this checkout to sign release builds

The repository's Gradle configuration reads local signing values from `android/keystore.properties`. That file is ignored by Git.

1. In VS Code, create `android/keystore.properties` (next to `android/settings.gradle.kts`).
2. Add these four lines, replacing the example Windows username and both password placeholders with your real values:

   ```properties
   storeFile=C:/Users/YOUR_WINDOWS_USERNAME/kuro-signing/kuro-upload-key.p12
   storePassword=REPLACE_WITH_YOUR_KEYSTORE_PASSWORD
   keyAlias=kuro-upload
   keyPassword=REPLACE_WITH_YOUR_KEY_PASSWORD
   ```

   Use the actual absolute path to the key. Forward slashes are intentional in this Java properties file and are accepted on Windows. Do not commit this file.

3. Confirm Git ignores it:

   ```powershell
   git check-ignore -v android/keystore.properties
   ```

   The command should print the matching `.gitignore` rule. If it prints nothing, stop and fix the ignore configuration before proceeding.

Gradle's release tasks now check that the properties and keystore exist, and fail with a setup message instead of silently producing an unsigned release artifact. Debug builds do not need this signing file.

## 5. Set the alpha version

Before each release, edit `android/app/build.gradle.kts` and set the next `versionName` and `versionCode`. The current development version is `0.1.0-alpha.4` with code `4`; for example, the next release could use `0.1.0-alpha.5` with code `5`.

For each release, increase `versionCode` by one and update the label. Android uses the code to decide whether an installed app can be upgraded. Never reuse or lower a code.

## 6. Run checks and build the signed APK

Open PowerShell in the repository root. Ensure Node.js/npm and Android Studio's Android SDK are installed. Run each command and stop to resolve any error before continuing. Use `npm.cmd` in PowerShell so Windows' script-execution policy does not block the `npm.ps1` wrapper:

```powershell
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw "Web tests failed" }
npm.cmd run android:sync
if ($LASTEXITCODE -ne 0) { throw "Android asset sync failed" }
Push-Location android
try {
    .\gradlew.bat --no-daemon --max-workers=1 "-Dorg.gradle.jvmargs=-Xmx640m" "-Pkotlin.compiler.execution.strategy=in-process" :core:test :somtoday:test :app:testDebugUnitTest :app:assembleRelease
    if ($LASTEXITCODE -ne 0) { throw "Android tests or signed APK build failed" }
} finally {
    Pop-Location
}
```

The release APK should be at:

```text
android/app/build/outputs/apk/release/app-release.apk
```

If a command fails, do not distribute the APK from an earlier build as though it contains the latest changes. Fix the issue and rerun the checks/build.

## Linux: create the signing key and build

The following commands are for Bash, run from the repository root unless noted. Install Node.js/npm, JDK 21, and Android Studio or the Android SDK command-line tools with Android SDK Platform 35 and Build-Tools. Set `ANDROID_HOME` to your SDK directory (commonly `$HOME/Android/Sdk`) if it is not already set; Gradle must also be able to find the SDK.

1. Create a private directory and generate the release key. `keytool` is included with JDK 21:

   ```bash
   mkdir -p "$HOME/kuro-signing"
   chmod 700 "$HOME/kuro-signing"
   umask 077
   keytool -genkeypair -v \
     -keystore "$HOME/kuro-signing/kuro-upload-key.p12" \
     -storetype PKCS12 \
     -alias kuro-upload \
     -keyalg RSA \
     -keysize 4096 \
     -validity 10000 \
     -dname "CN=KURO Alpha, O=KURO, C=NL"
   ```

   Enter a strong password when prompted, and use the same password for the keystore and key (PKCS12 requires this). Keep it in a password manager. Back up the `.p12` file and password securely. Do not put either in Git or share them with testers.

2. Create `android/keystore.properties` with the absolute path to the key and the passwords entered above:

   ```properties
   storeFile=/home/YOUR_LINUX_USERNAME/kuro-signing/kuro-upload-key.p12
   storePassword=REPLACE_WITH_YOUR_KEYSTORE_PASSWORD
   keyAlias=kuro-upload
   keyPassword=REPLACE_WITH_YOUR_KEY_PASSWORD
   ```

   Replace the example path and both password placeholders. Do not commit this file. Confirm it is ignored:

   ```bash
   git check-ignore -v android/keystore.properties
   ```

   The command should print the matching `.gitignore` rule. If it prints nothing, stop and fix the ignore configuration before proceeding.

3. Set the next alpha version as described in section 5, then install dependencies, run the web tests and sync the Android assets, and run the Android tests/build:

   ```bash
   set -e
   npm ci
   npm test
   npm run android:sync
   (
     cd android
     ./gradlew --no-daemon --max-workers=1 \
       "-Dorg.gradle.jvmargs=-Xmx640m" \
       "-Pkotlin.compiler.execution.strategy=in-process" \
       :core:test :somtoday:test :app:testDebugUnitTest :app:assembleRelease
   )
   ```

   The signed release APK is `android/app/build/outputs/apk/release/app-release.apk`. If any command fails, do not distribute an APK from an earlier build as though it contains the latest changes.

4. Verify the APK checksum and signature. `sha256sum` is usually available on Linux. Find the installed Build-Tools version under `$ANDROID_HOME/build-tools/`, and substitute it below:

   ```bash
   APK=android/app/build/outputs/apk/release/app-release.apk
   sha256sum "$APK"
   "$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --verbose --print-certs "$APK"
   ```

   Replace `35.0.0` with an installed version. Verification should succeed and print a signer certificate. If `apksigner` is missing, install Android SDK Build-Tools from Android Studio's SDK Manager.

Continue with sections 7–9 to install and test the release APK on a spare phone, share it with testers, and handle feedback. In section 7, skip the PowerShell-specific checksum and signature commands in items 1–2; the Linux commands above cover those checks. Use the checksum printed above when sharing the APK.

## 7. Verify the APK before sending it

1. Confirm the file exists and record its SHA-256 checksum:

   ```powershell
   $apk = "android\app\build\outputs\apk\release\app-release.apk"
   Get-Item $apk
   Get-FileHash -Algorithm SHA256 $apk
   ```

2. Verify its signing certificate with Android SDK Build Tools' `apksigner`. In Android Studio, find the SDK location under **Settings → Languages & Frameworks → Android SDK**, then choose the installed Build Tools version. For example, if the SDK is in the default Windows location and Build Tools `35.0.0` is installed:

   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\build-tools\35.0.0\apksigner.bat" verify --verbose --print-certs $apk
   ```

   Adjust the SDK path and Build Tools version to match your installation. Verification should succeed and print a signer certificate. If `apksigner` is missing, install Android SDK Build-Tools from Android Studio's SDK Manager.

3. Install and test this **release** APK on a spare Android phone before sending it. Check first launch, the launcher icon, provider connect/disconnect, timetable refresh, offline cached display, widgets, and the flows you told testers are in scope.
4. If that phone has a debug build installed, Android will usually reject the release APK as an update because debug and release use different keys. Uninstall the debug app first, then install the release APK; uninstalling clears its local app data and provider credentials. Once the release APK is installed, later APKs signed with this same release key can be installed as updates without uninstalling.

## 8. Share with friends

1. Send only `app-release.apk`, not the `.p12` key or `keystore.properties`.
2. Share the SHA-256 checksum from step 7 separately so testers can compare it with their downloaded file.
3. Explain that this is a private alpha APK from outside Google Play. On Android, the tester may need to allow their browser or file manager to **Install unknown apps**, then confirm the install. They should only install APKs they trust.
4. Send a short note with the alpha version, supported/tested devices, experimental or unsupported features, how to report bugs, and a reminder not to send credentials or secrets.
5. Keep a record of which version each tester installed. When sharing an update, send the new APK and checksum, keep the same signing key, increase `versionCode`, and ask testers to install over the existing app.

## 9. After feedback

Triage reports into reproducible bugs, provider compatibility issues, and feature requests. Ask for sanitized logs or screenshots only when needed; redact names, school details, timetable content, and any authentication data. Fix the highest-impact issues, rerun the test/build steps, increment the version, and send a new APK signed with the same key.
