# KURO Android setup and status

## What is implemented

The Android project is a native Kotlin/Compose application. It has three modules:

- `:core` defines the normalized timetable, lesson, homework, cache metadata, and provider result/error contracts. Dates and timestamps use `kotlinx-datetime` and serialize in ISO format.
- `:somtoday` contains the platform-neutral Somtoday API adapter, pagination, response parsing, mapping, and provider errors. HTTP transport and token delivery are interfaces, not Android dependencies.
- `:app` supplies the `HttpURLConnection` transport, AppAuth authorization-code flow, Android Keystore credential encryption, app-private snapshot cache, repository, Compose screens, and WorkManager refresh.

The app can display timetable and homework snapshots, refresh them independently, keep the last successful snapshots when a refresh fails, and schedule a six-hour network-constrained background refresh. The manual and background refreshes currently cover today through the next 21 days. The local snapshot cache contains normalized data, not provider tokens.

## Build and tests

Install Android Studio with JDK 17 or newer and Android SDK Platform 35. From the repository root:

```powershell
cd android
.\gradlew.bat :app:assembleDebug
.\gradlew.bat :core:test :somtoday:test :app:testDebugUnitTest
```

The debug APK is written under `app/build/outputs/apk/debug/`. Do not commit `local.properties`, which should contain only the local Android SDK path.

## Somtoday connection: implementation versus verification

The native flow is present, but a real account connection is **not verified**:

- Authorization uses the historical `somtoday-leerling-native` client ID, the documented Somtoday authorize/token endpoints, a random `state`, and PKCE S256.
- AppAuth returns the authorization response to a non-exported in-app callback activity. The callback validates the saved, short-lived state, redirect, and issuer where supplied before exchanging the code.
- The callback validator accepts only the historical redirect and the two documented SomWear-observed host/port variants; all variants still require the original saved OAuth request, matching state, and PKCE verifier.
- The redirect currently requested is `somtoday://nl.topicus.somtoday.leerling/oauth/callback`. OIDC discovery confirms Somtoday's endpoints and S256 support; the authorization endpoint accepted this URI through the start of the sign-in flow. The post-login redirect and KURO's authorization to use this client/redirect have not been verified with an account.
- School discovery is not implemented. The first screen asks for a school name and tenant UUID; do not treat this as a user-friendly or validated school-selection flow.

Do not treat the login button as evidence of a working production integration. Before release, verify the client/redirect registration and complete a real-device login, token exchange, refresh, and logout with an authorized test account. If Somtoday rejects the redirect or client, obtain a supported KURO callback/client registration rather than substituting another URI or weakening validation.

If a login attempt fails, the app identifies the stage (authorization, callback validation, token exchange, or secure credential storage) and may show a sanitized OAuth error code. It never displays or logs the authorization code, access token, refresh token, or raw OAuth error description. Share only the stage and code when reporting a failure.

## Credential and cache boundaries

- Refresh tokens and pending OAuth state are encrypted with AES-GCM using keys held by Android Keystore. They are stored in app-private preferences; the access token stays in process memory.
- Token-bearing requests are not logged. Provider tokens are not serialized into snapshots or sent to Wear OS.
- Timetable and homework snapshots are kept separately in app-private storage. A failure in one request does not discard success from the other. On refresh failure, the last saved snapshot remains visible and is marked as cached.
- Logout removes the credential and that account's local snapshots.
- The timetable cache is app-private but is not encrypted. Cloud synchronization, Wear OS delivery, widgets, notifications, and multi-account management are not included.

## Known gaps

- Complete real-account OAuth/callback verification and token lifecycle testing.
- Replace manual tenant UUID entry with verified Somtoday school discovery.
- Validate the Kotlin response mappings and pagination against sanitized responses from an authorized account or authoritative API material.
- Add Android storage/repository instrumentation tests and device-level offline/login tests.
- Confirm background-refresh timing on supported Android versions.
- Add Zermelo, cloud synchronization, Wear OS, and widgets in later milestones.

SomWear documentation was used as historical reference for PKCE, local caching, and independent homework failures. Its source implementation is not present for verification; the Android code does not reproduce its storage or synchronization architecture.
