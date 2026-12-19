# Offline & Demo Mode

## Demo Mode
- `data_mode` preference (`somwear_auth` SharedPreferences) is set to `"demo"` when user explicitly opts for it, or automatically falls back to demo when no valid refresh token exists.
- In demo mode, `PhoneTimetableRepository.currentSource()` returns `MockTimetableRepository` which has static mock data for a full week of lessons and some homework.
- Demo mode is persisted across app launches. To switch back to live data, the user logs in via the Auth Screen or selects "Verbinden met Somtoday" (Use Somtoday).

## Connected Mode
- Requires a valid refresh token stored encrypted via Android Keystore.
- The API client fetches a fresh access token on first use; subsequent calls cache it in memory with 60-second slack.
- All timetable and homework data is fetched live from Somtoday API.

## Graceful Degradation
- If refresh fails (400/401), the session is considered expired and the user is returned to the login screen.
- If the API is unreachable (network error), the cached timetable remains available and the UI shows an error message; sync notifications are posted.
- Widgets always display whatever data is cached; if no data exists, they show "Nog geen rooster bijgewerkt" / "Demogegevens".

## Session Expiry
- `accessToken()` enforces a 60-second safety margin before expiry; remaining time below that triggers refresh.
- `authenticationRejected()` clears all stored tokens, unmarks connected, resets `data_mode` to `"demo"`, and displays a persistent UI status message.

## Wear OS Offline Behaviour
- The Wear app (`MainActivity.kt`) uses snapshot data from local `timetable` SharedPreferences.
- If data is missing or older than 24 hours, it displays "Demogegevens · nog niet verbonden" in the status line.
- A refresh button sends a wearable message `/refresh` to the paired phone.
- The phone's sync worker (`TimetableSyncWorker`) runs periodically; Wear receives the data change through the SharedPreferences listener only, not through the data item path (see Architecture caveat).