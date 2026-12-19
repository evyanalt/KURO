# Authentication

## Overview
SomWear authenticates to Somtoday using OAuth 2.0 with the Authorization Code flow and PKCE (Proof Key for Code Exchange). Only the rotating refresh token is persisted; access tokens are kept in memory only.

## OAuth Configuration
Defined in `mobile/src/main/java/com/evyan/somwearos/auth/Pkce.kt`:

| Setting | Value |
|---|---|
| Authorization endpoint | `https://inloggen.somtoday.nl/oauth2/authorize` |
| Token endpoint | `https://inloggen.somtoday.nl/oauth2/token` |
| Client ID | `somtoday-leerling-native` |
| Redirect URI | `somtoday://nl.topicus.somtoday.leerling/oauth/callback` |
| Scope | `openid` |
| Session parameter | `no_session` |
| Response issuer | `https://somtoday.nl` |

## PKCE Flow
1. `SomtodayOAuth.newRequest()` generates:
   - A random **verifier** (43–128 chars, URL-safe Base64 from `SecureRandom`)
   - A **challenge** (SHA-256 hash of verifier, Base64url-encoded without padding)
   - A random **state** value
2. `SomtodayOAuth.buildAuthorizationUrl(request)` constructs the authorization URL with `code_challenge_method=S256`.
3. The login session (state + verifier) is stored encrypted (AES/GCM via Android Keystore, alias `somwear.login-attempt`) in the `PendingLoginAttemptStore` with a **5-minute lifetime**. The blob survives process death because it is written to SharedPreferences.
4. The browser (Custom Tabs) opens the authorization URL.
5. Somtoday redirects back to the redirect URI; `OAuthCallbackActivity` receives it via `ACTION_VIEW`.

## Callback Validation
`SomtodayAuthClient.validateCallback()` (companion function) enforces:
- Only three accepted URI shapes:
  - `somtoday://nl.topicus.somtoday.leerling/oauth/callback` (documented, no port)
  - Same host with explicit port 443 (observed in some Somtoday callbacks)
  - `somtoday://nl.topicus.leerling:443/oauth/callback` (observed on a physical device)
- No user info and no fragment allowed.
- Query parameters must be unique, non-duplicated pairs.
- Only these parameters are accepted: `code`, `state`, `error`, `error_description`, `session_state`, `iss`. Unknown parameters cause rejection with a sanitized parameter list (letters/digits/`_`/`-`, max 40 chars per name).
- `state` must be present.
- `iss`, when present, must equal `https://somtoday.nl` exactly.
- `code` and `error` are mutually exclusive; one must be present.
- Error details from URI components are never logged in raw form — only filtered components (`safeUriComponents`) are shown (letters/digits/`._:/-`, max 100 chars).

## Token Exchange
`completeCallback()`:
1. Validates the callback (see above).
2. Consumes the pending login attempt (`LoginAttemptValidator.consume`): checks state match with constant-time comparison (`MessageDigest.isEqual`) and expiry.
3. Exchanges the authorization code at the token endpoint using form parameters including `code_verifier`.
4. Requires a non-blank refresh token in the response; otherwise the login fails.
5. Saves the refresh token encrypted via `RefreshTokenStore` and marks the app connected (`connected=true`, `data_mode=connected`) in SharedPreferences (`somwear_auth`).
6. Triggers an immediate timetable sync (`TimetableSync.refreshAndSync()`); sync failure does not fail the login.

## Token Refresh
`accessToken(forceRefresh)`:
- Returns the cached access token when it expires more than 60 seconds in the future (unless `forceRefresh`).
- Otherwise uses the refresh token grant; a single `Mutex` prevents concurrent refreshes.
- Rotates the stored refresh token when the server returns a new one.
- On HTTP 400/401 during refresh, calls `authenticationRejected()` which clears the refresh token and marks the session expired, surfacing "Je sessie is verlopen. Verbind opnieuw met Somtoday."

## Token Storage
- **RefreshTokenStore** (`RefreshTokenStore.kt`): AES-256/GCM key in Android Keystore (alias `somwear.refresh-token`); ciphertext + IV stored in SharedPreferences (`somwear_auth`).
- **Access token**: memory only (`SomtodayAuthClient.inMemory`), never written to disk.
- `TokenResponse.toString()` redacts all secret fields to prevent accidental logging.

## API URL Validation
`validateApiBase()` enforces that the server-provided `somtoday_api_url` is HTTPS, on `somtoday.nl` or a subdomain, without user info/query/fragment, and with an empty or `/` path. Default base: `https://api.somtoday.nl`.

## Logout
`logout()` clears:
- Pending login attempt (and its Keystore key)
- Refresh token store (and its Keystore key)
- In-memory token
- Connected/API URL/tenant preferences
- Connected-mode timetable cache
- Switches `data_mode` back to `demo`

## Authentication States
`AuthState.kt` defines `AuthenticationState` (`DISCONNECTED`, `CONNECTING`, `CONNECTED`, `FAILED`, `CALLBACK_UNAVAILABLE`) and an observable `AuthenticationStateStore`. The main UI instead reads SharedPreferences (`connected`, `data_mode`, `ui_status`) through a change listener, driving the settings/Auth screen.

## Callback Test Harness (Development)
The `callbacktest` package provides an offline, mock-only OAuth callback tester:
- `MockCallbackSession`: generates a mock state, validates documented URI shape (`somtoday://nl.topicus.somtoday.leerling/oauth/callback`), rejects unknown params, checks constant-time state equality, enforces expiry (5 min), and rejects replay after consume.
- Observed real-world variant constants (`somtodayleerling://oauth:443/callback`) are documented but intentionally not accepted by the mock validator.
- `MockCallbackPrototype` holds process-local state; nothing is written to disk or logged.
- `CallbackTestActivity` (exported, `ACTION_VIEW`-capable) receives test callbacks and renders results in `CallbackTestScreen` with fully localized strings.
