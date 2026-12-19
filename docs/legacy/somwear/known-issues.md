# Known Issues & Troubleshooting

## Architectural Notes

### Wear OS Data Path Mismatch
**Status: false positive / finding corrected.** The phone publishes `/timetable` Data Layer items in `TimetableSync.publish()`. The Watch has `TimetableListenerService.onDataChanged()`, registered for `DATA_CHANGED` in the Wear manifest, which copies `response`, `revision`, and `receivedAt` into the watch `timetable` SharedPreferences. `WearApp` registers a SharedPreferences change listener and decodes `response` for rendering, so the Data Layer and local UI storage are connected. The watch can also request a refresh with `/refresh`; the phone has `RefreshMessageService.onMessageReceived()` registered for that path. The timetable can therefore be received and consumed, provided the paired apps and Wear Data Layer permissions/connection are functioning.

No watch-side `/refresh` message handler is implemented, but the watch is the sender and the phone is the receiver, so this is not an operational mismatch. Initial startup also automatically requests `/refresh`, and falls back to demo data if no snapshot has been received.

### WidgetRefreshQueue Missing
**Status: false positive.** `WidgetRefreshQueue` is defined in `SomWearGlanceWidget.kt` and `ScheduleRefreshNotifications.kt` correctly references it. It enqueues `WidgetRefreshWorker` through WorkManager. Unit compilation and the project test task succeeded, confirming this is not a missing implementation or unresolved import.

### Unused / Divergent Code Paths
- **Status: confirmed.** `WidgetType.NEXT_TEST` is present in `WidgetType`, but `WidgetPresenter.present()` always returns `"Toetsinformatie niet beschikbaar"` and `"De roostergegevens bevatten geen herkenbaar toetsveld"`. The shared `TimetableResponse`/`Lesson`/`Homework` models have no test or exam field, and the mobile API mapping contains no test parser. Builder and available-widget lists explicitly exclude or disclaim NEXT_TEST, although enum and fallback presenter paths remain. This is genuinely unimplemented test detection.
- `WidgetConfig.accentArgb`, `monochrome`, `transparent`, `showBorder`, `density`, `typographyScale`, `centered` fields exist but appear unused by the current presentation layer.
- `SomWearWidgetReceiver` is declared in the manifest but no widget provider XML (`@xml/somwear_widget_info`) or Glance service implementation was found in the scanned source; widget presets/config encode/decode exists but may not be wired to actual widgets.

### Serialization Tolerance
**Status: partially confirmed.** `TimetableJson.decode` uses `ignoreUnknownKeys = true`, so unknown timetable fields are ignored. Fields with defaults are also defaulted when omitted, but missing required fields (for example `revision`, `generatedAtEpochMillis`, or `days`) cause decoding to fail, not a silent null object. `WidgetConfigCodec` uses `ignoreUnknownKeys = false`, so unknown config fields, unknown enum values, malformed values, or unsupported versions can fail decoding and fall back to defaults in `WidgetConfigStore`. Strictness is more likely to break older clients that encounter newer config/preset fields than to corrupt a valid existing configuration.

## Troubleshooting

### OAuth Login Fails
| Symptom | Likely Cause | Fix |
|---|---|---|
| "De inlogpoging is verlopen. Probeer opnieuw." | Pending login attempt expired (5 min TTL) or `RefreshTokenStore` key deleted from Keystore | Restart login from Auth screen. Clear app data if KeyStore state is inconsistent. |
| "De beveiligingscontrole is mislukt." | State parameter mismatch (CSRF check) | Clear login state, try again. |
| "De callback mist de beveiligingsstatus." | Missing `state` param in callback URI | Verify redirect URI and browser handling. |
| Somtoday server rejected token / session expired | `data_mode` not `"connected"` or refresh token missing | Log in again via Auth screen; toggle demo→connected. |

### Sync Doesn't Happen
| Symptom | Likely Cause | Fix |
|---|---|---|
| No data after launch | Cache empty + no network | Ensure `POST_NOTIFICATIONS` granted, then tap "Synchroniseer" on home screen. |
| Stale data on Wear | Watch reads local snapshot only | Tap "Ververs" on the Wear app to send `/refresh` message to phone. |
| Widget never updates | `SomWearGlanceWidget().updateAll()` failure logged | Check logcat for "Timetable cache updated, but widget refresh failed". |

### Homework Warnings
If `SomtodayApiClient.homeworkWarnings` is non-empty after fetch, UI shows: `"Rooster opgehaald, maar huiswerk is onvolledig: ..."`. A single endpoint failure (HTTP 500 etc.) is tolerated; only HTTP 401 propagates and triggers session rejection.

### Compose Theme Colors
The theme uses a brown/orange color scheme (`DarkColorScheme` / `LightColorScheme`) with `dynamicColor` default true on Android 12+. Dynamic colors may override the fixed scheme if the device supports Material You theming.

### Build / Dependency Notes
- Kotlin 2.2.10 + Compose BOM 2026.02.01 pairing is unusual; verify no ABI mismatch on target devices.
- Wear Compose vs Mobile Compose versions are both resolved from the same BOM — potential runtime classpath divergence if Wear libraries are not present on the device's system image.