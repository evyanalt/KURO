# KURO Android setup and status

## What is implemented

The Android project uses the existing React/Vite application as its UI, bundled locally with Capacitor. Native Kotlin services handle Somtoday authentication, provider requests, secure storage, local snapshots, and background refresh. It has three modules:

- `:core` defines the normalized timetable, lesson, homework, cache metadata, and provider result/error contracts. Dates and timestamps use `kotlinx-datetime` and serialize in ISO format.
- `:somtoday` contains the platform-neutral Somtoday API adapter, pagination, response parsing, mapping, and provider errors. HTTP transport and token delivery are interfaces, not Android dependencies.
- `:app` supplies the `HttpURLConnection` transports, Somtoday AppAuth authorization-code flow, Android Keystore credential encryption for both providers, app-private snapshot cache, provider repositories, WorkManager refresh, Capacitor `BridgeActivity`, and native Somtoday/Zermelo bridge plugins.

The web UI is shared between browser and Android. The Android package renders only bundled local Vite assets and does not require the hosted website. The bridge returns account status and normalized snapshots and accepts refresh/connect/disconnect requests; it never exposes access tokens, refresh tokens, authorization codes, or PKCE material to JavaScript.

KURO animated backgrounds are CSS effects rendered inside the bundled WebView UI. Native Android live wallpapers are discontinued because a `WallpaperService` cannot reproduce the React/WebGL effects with sufficient visual parity.

The app can display Somtoday and Zermelo timetable snapshots, keep the last successful snapshot when a refresh fails, and schedule a six-hour network-constrained background refresh for connected providers. Manual and background refreshes currently cover today through the next 21 days. The local snapshot cache contains normalized data, not provider tokens. Somtoday homework appears separately from local editable assignments and retains optional deadlines; Zermelo homework is not implemented.

KURO can schedule local lesson, break, daily, and timetable-change notifications for the next 21 days. Notification permission is requested from **Settings → Notifications**. Android preserves scheduled local notifications when KURO is closed and restores them after device restart. Android may defer notifications when exact-alarm access is disabled; the notification settings include an optional link to enable it. Timetable-change alerts are based on a comparison with the last locally seen provider schedule and are generated after KURO synchronizes in the foreground. A six-hour background refresh cannot reconcile notification plans while the UI is closed, so refreshed changes are handled the next time KURO opens or resumes. Notification preferences and schedule fingerprints are local app data; no notification service receives provider credentials or timetable data. Web builds do not use server push and can deliver only while KURO remains open.

Android also provides two home-screen widgets: **Next lessons** (up to three current/upcoming lessons) and **Today** (up to five lessons, with an overflow count). They render the selected provider's normalized local snapshot only; they do not make network requests or receive provider credentials. Widgets refresh after app/background sync, provider changes, disconnects, and date/time changes. Android may defer their periodic 30-minute refresh, so the displayed timetable can be stale while offline.

To add one, long-press an empty area of the Android home screen, open **Widgets**, find **KURO**, then drag **Next lesson** or **Today** onto the screen. Connect a provider and open KURO once to populate the local cache. **Next lesson** looks ahead to the next school day in the cached range if there are no more lessons today; tapping it opens that date in KURO's timetable. **Today** opens today's timetable. If no provider is connected, tapping a widget opens provider setup; if a provider is connected but its timetable is not cached, the widget prompts you to open KURO to synchronize.

## Build and tests

Install Node.js/npm, Android Studio with JDK 21, and Android SDK Platform 35. From the repository root, build and sync the UI before Gradle:

```powershell
npm install
npm run android:sync
cd android
.\gradlew.bat :app:assembleDebug
.\gradlew.bat :core:test :somtoday:test :app:testDebugUnitTest
```

The debug APK is written under `app/build/outputs/apk/debug/`. Do not commit `local.properties`, which should contain only the local Android SDK path.

For a signed APK to share with testers, see the [friend alpha release guide](ANDROID_ALPHA_RELEASE.md). Do not distribute the debug APK as a release.

For iterative UI work, use `npm run dev` in a browser. Android loads the packaged `dist/` output, so rerun `npm run android:sync` after web changes and rebuild the APK. `npm run android:open` opens the Android project in Android Studio.

## Somtoday connection: implementation versus verification

The native flow has been reported working with a real account: sign-in, timetable retrieval, and homework retrieval were confirmed during development. Broader release verification is still needed:

- Authorization uses the historical `somtoday-leerling-native` client ID, the documented Somtoday authorize/token endpoints, a random `state`, and PKCE S256.
- AppAuth returns the authorization response to a non-exported in-app callback activity. The callback validates the saved, short-lived state, redirect, and issuer where supplied before exchanging the code.
- The callback validator accepts only the historical redirect and the two documented SomWear-observed host/port variants; all variants still require the original saved OAuth request, matching state, and PKCE verifier.
- The redirect currently requested is `somtoday://nl.topicus.somtoday.leerling/oauth/callback`. The working account flow demonstrates that the current user's sign-in and callback path work; it does not independently establish a public registration guarantee for all users or environments.
- School discovery is not implemented. The first screen asks for a school name and tenant UUID; do not treat this as a user-friendly or validated school-selection flow.

Before release, repeat real-device login, token exchange, refresh, and logout tests with an authorized test account and verify the client/redirect registration conditions. If Somtoday rejects the redirect or client in another environment, obtain a supported KURO callback/client registration rather than substituting another URI or weakening validation.

If a login attempt fails, the app identifies the stage (authorization, callback validation, token exchange, or secure credential storage) and may show a sanitized OAuth error code. It never displays or logs the authorization code, access token, refresh token, or raw OAuth error description. Share only the stage and code when reporting a failure.

## Credential and cache boundaries

- Refresh tokens and pending OAuth state are encrypted with AES-GCM using keys held by Android Keystore. They are stored in app-private preferences; the access token stays in process memory.
- Zermelo's access token is encrypted in app-private preferences using a separate Android Keystore key. Its linking code is submitted directly to Zermelo from native networking and is never passed through the JavaScript bridge.
- Token-bearing requests are not logged. Provider tokens are not serialized into snapshots or sent to Wear OS.
- Timetable and homework snapshots are kept separately in app-private storage. A failure in one request does not discard success from the other. On refresh failure, the last saved snapshot remains visible and is marked as cached.
- Logout removes the credential and that account's local snapshots.
- The timetable cache is app-private but is not encrypted. Cloud synchronization, Wear OS delivery, and multi-account management are not included.
- `SomtodayBridge` and `ZermeloBridge` are the web-to-native service boundaries. The Zermelo bridge accepts only a portal identifier and one-time linking code; no token-bearing values are returned to JavaScript.
- The native provider adapters are selected only when Capacitor reports Android. Standard browser builds use same-origin Pages Functions for provider access.

## Known gaps

- Complete repeatable real-device OAuth/callback and token lifecycle testing across supported Android versions.
- Test the shared UI on devices, including system bars, safe areas, route back behavior, refresh, resume, authentication return, and offline rendering.
- Replace manual tenant UUID entry with verified Somtoday school discovery.
- Validate the Kotlin response mappings and pagination against sanitized responses from an authorized account or authoritative API material.
- Add Android storage/repository instrumentation tests and device-level offline/login tests.
- Verify both home-screen widgets on physical Android launchers, including resizing, empty/offline states, provider switching, and stale cached data.
- Confirm background-refresh timing on supported Android versions.
- Verify Zermelo request parameters, token lifetime, and response mapping against a consenting real portal; current evidence is community-derived.
- Add Zermelo homework, cloud synchronization, and Wear OS in later milestones.

SomWear documentation was used as historical reference for PKCE, local caching, and independent homework failures. Its source implementation is not present for verification; the Android code does not reproduce its storage or synchronization architecture.
