# Somtoday integration status and setup

## Current status

KURO has a reusable Somtoday API foundation:

- OAuth PKCE and state generation
- Strict callback validation helpers
- Access-token expiry and refresh handling
- A web credential-store boundary that does not persist provider tokens in local storage
- Paginated `/rest/v1/afspraken` fetching
- Student resolution
- Homework fetching from all three documented Somtoday endpoints
- Grade fetching from the community-documented individual-results endpoint
- Independent timetable and homework results
- Normalized lesson, homework, and grade mapping
- Mockable HTTP and sanitized fixture tests

The API adapters, Android authentication and a Cloudflare Pages web-backend scaffold now exist. Android connectivity was confirmed during development; **web OAuth is not yet deployable until Somtoday approves KURO's HTTPS callback/client and Cloudflare is configured**. See [Android setup and status](ANDROID_SETUP.md) and [Cloudflare web sync setup](CLOUDFLARE_WEB_SYNC.md).

## Verified facts

Somtoday exposes live OIDC discovery metadata at:

- `https://inloggen.somtoday.nl/.well-known/openid-configuration`

The discovery document confirms:

- Authorization endpoint: `https://inloggen.somtoday.nl/oauth2/authorize`
- Token endpoint: `https://inloggen.somtoday.nl/oauth2/token`
- Issuer: `https://somtoday.nl`
- Supported PKCE methods include `S256`
- Refresh-token grant support

Community-documented timetable and homework mappings remain subject to real-response verification.

The community Somtoday API docs also describe `GET /rest/v1/resultaten/huidigVoorLeerling/{id}` with `Range: items=...` pagination. KURO requests that documented form first, then retries with the homework-style `items=...` query parameter if the grade request returns 404. On the connected Android test account, both the documented form and the `items=0-99` fallback returned empty 404 responses. The `Server: cloudflare` header is part of Somtoday's API response path, not evidence that KURO's proxy handled it. KURO excludes aggregate average rows and maps numeric individual results to the gradebook. Grade weighting and maximum-score semantics are not established by that reference, so KURO currently assumes grades are out of 10 with a default weight of 1. An authoritative current Somtoday API contract is needed to resolve the 404. See [provider research](../integrations/PROVIDER_RESEARCH.md#somtoday-grades).

## Browser authentication status

The historical native redirect URI is a custom deep link:

```text
somtoday://nl.topicus.somtoday.leerling/oauth/callback
```

That URI belongs to an app/native callback model. It is not evidence that a current KURO web deployment is registered with Somtoday as an OAuth redirect target.

KURO now has a same-origin Cloudflare Pages Functions backend (BFF) that is designed to:

- Start an OAuth Authorization Code + PKCE flow and persist a short-lived, encrypted attempt.
- Validate the exact callback, state, expiry, and an HttpOnly nonce cookie.
- Exchange and refresh tokens on the server.
- Keep credentials encrypted in Cloudflare D1 and send the browser only normalized data and an opaque HttpOnly session cookie.
- Fetch timetable and homework independently, with the browser's normalized local cache available for offline reads.

This is implementation scaffolding, **not a verified web login**. It cannot connect until a Cloudflare Pages deployment, D1 database, encryption key, approved Somtoday web client ID, and exact registered callback are configured. See [Cloudflare web sync setup](CLOUDFLARE_WEB_SYNC.md).

Until those requirements are met, the web provider does not:

- Open a fabricated callback flow
- Accept a user-provided password
- Store refresh tokens in `localStorage`
- Store access or refresh tokens in provider snapshots
- Impersonate the Somtoday app

The web provider connection action stays unavailable until one of these options is implemented and verified:

1. **Complete the Cloudflare BFF setup**
   - Register the exact KURO-owned HTTPS callback with Somtoday.
   - Configure Cloudflare Pages and its D1 binding.
   - Use a Somtoday-approved web client ID; do not assume the native ID is accepted.
   - Test callback, token exchange, refresh, disconnect, and offline behavior with an authorized account before claiming production support.

Do not assume the historical native client ID is registered for a new KURO callback.

## Native Android status

The Android app implements the documented native authorization-code flow with PKCE S256 and state validation, an AppAuth callback handoff, Android Keystore-backed AES-GCM credential encryption, token refresh, and logout. It stores refresh tokens encrypted and keeps access tokens in memory. The app asks the user to enter a tenant UUID because no verified school-directory endpoint is available in this repository.

This is implementation scaffolding, not verified account connectivity. The historical redirect URI was observed reaching the Somtoday login page, but its post-login callback, client/redirect registration for KURO, and token exchange have not been tested with a real account. Do not claim or release the Android app as a working Somtoday login until those steps pass on a real device with an authorized test account. The implementation and setup constraints are documented in [Android setup and status](ANDROID_SETUP.md).

## API behavior

The implementation maps:

- `/rest/v1/leerlingen`
- `/rest/v1/afspraken`
- `/rest/v1/studiewijzeritemafspraaktoekenningen`
- `/rest/v1/studiewijzeritemdagtoekenningen`
- `/rest/v1/studiewijzeritemweektoekenningen`
- `/rest/v1/resultaten/huidigVoorLeerling/{leerlingId}`

The API client:

- Requests 100-item pages and bounds pagination at 20 pages.
- Reads `Content-Range` when available.
- Limits timetable ranges to 31 days.
- Retries a 401 once through the refresh-token path.
- Maps 429 responses to rate-limit results.
- Returns explicit `unauthorized`, `network`, `API`, `parsing`, and `pagination` failures.
- Keeps homework failures independent from timetable success.
- Exposes partial homework warnings without discarding valid assignments.
- Uses the documented `Range` header for grade pagination, with a homework-style query-parameter fallback on HTTP 404, and filters average rows before displaying results.

## Credential custody

The web provider uses a `SomtodayCredentialStore` interface:

- Access and refresh tokens stay outside normalized timetable/homework snapshots.
- The web implementation must not use ordinary `localStorage` for refresh tokens.
- Future cloud storage requires a separate credential-vault design and explicit opt-in.
- Logout removes the platform credential record and connected account cache.

The Android app separately encrypts refresh credentials and short-lived OAuth state with AES-GCM keys held by Android Keystore. Access tokens stay in process memory. Android timetable/homework snapshots are app-private local data and are not encrypted; no provider credentials are included in those snapshots or transmitted to Wear OS.

## Tests

Run the web suites:

```sh
npm test
npm run build
```

The Somtoday tests use in-memory credentials and mocked HTTP responses only. They include PKCE generation, callback/state validation, refresh and 401 behavior, response parsing, pagination, empty days, cancellation/change states, and independent homework failures.

Run the Android suites from `android/`:

```powershell
.\gradlew.bat :core:test :somtoday:test :app:testDebugUnitTest :app:assembleDebug
```

Android unit tests cover normalized snapshot serialization, provider mapping/pagination/partial homework and grade behavior, and PKCE/state/callback-shape helpers. Live OAuth, Android Keystore behavior, and actual account API responses still require device/instrumentation verification.
