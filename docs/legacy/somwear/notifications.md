# Notifications & Widgets

## Notification System

### Channel & Notification IDs
- Channel ID: `schedule_refresh` ("Roostersynchronisatie", importance DEFAULT).
- Notification ID: `4102` (fixed constant reused for all schedule notifications — success, failure, queued).
- Icon: `android.R.drawable.stat_notify_sync` (system sync icon).
- Action icon on failure notification: same sync icon with label "Refresh schedule".

### Posting notifications
`ScheduleRefreshNotifications` (object) provides:
- `canPost(context)`: true when POST_NOTIFICATIONS is granted (API < 33 always OK) and notifications are enabled app-wide.
- `showQueued(context)`: "Refresh schedule" / "De verversing wordt uitgevoerd zodra Android dit toestaat en er een netwerk beschikbaar is."
- `showSuccess(context)`: "Rooster bijgewerkt" / "Je rooster en widgets zijn vernieuwd."
- `showFailure(context, detail)`: "Rooster niet bijgewerkt" + detail + action button.

### Behaviour
- `setOnlyAlertOnce(true)` + `setAutoCancel(true)`; content intent opens `MainActivity` with `FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE`.
- Failure notifications include a "Refresh schedule" action pointing at `RefreshScheduleReceiver` with action `com.evyan.somwearos.action.REFRESH_SCHEDULE`.
- `SecurityException` during `notify` is caught and logged (`SomWearNotifications`) so missing permission doesn't crash.
- The channel is created on every `show(...)` call (idempotent).

## Widget System

### Widget Receiver (manifest)
`com.evyan.somwearos.widget.SomWearWidgetReceiver` handles `APPWIDGET_UPDATE`, meta-data provider at `@xml/somwear_widget_info`, label "SomWear".

### Widget Types
Enum `WidgetType`: NEXT_LESSON, SCHOOL_DAY_COUNTDOWN, TODAY_SCHEDULE, NEXT_TEST, LESSON_PROGRESS, REFRESH_STATUS.

### Widget Configuration
`WidgetConfig` (data class, version 1) includes toggles for subject/classroom/teacher/times/countdown/duration/breaks/cancelled/homework display, `lessonCount` (1–8), appearance SYSTEM/LIGHT/DARK, accentArgb, monochrome, transparent, cornerRadius (8–36), showBorder, density COMFORTABLE/COMPACT, typographyScale (0.8–1.3), centered. `normalized()` clamps values and resets version to CURRENT_VERSION.

### Presets
`WidgetPreset(format = "somwear-widget-preset", version = 1, name, config)`; validation rules enforce name non-blank/trimmed/≤48 chars, version==1, lessonCount 1..8, cornerRadius 8..36, typographyScale finite and within 0.8..1.3, accentArgb in [0, 0xFFFFFFFF].

### Widget Presentation
`WidgetPresenter.present(response, config, now, lastSyncMillis, syncError)`:
- Null response → empty state "Nog geen rooster".
- NEXT_LESSON: current lesson ("Nu bezig") with progress; else next lesson countdown ("Over X min"); else empty.
- LESSON_PROGRESS: progress bar fraction computed as elapsed/total seconds coerced [0..1].
- SCHOOL_DAY_COUNTDOWN: countdown to end of last active (uncancelled) lesson; "Schooldag afgelopen" when negative; shows current lesson card.
- TODAY_SCHEDULE: filtered uncancelled (unless showCancelled) lessons after now; optional breaks inserted when gap ≥10 min between consecutive displayed lessons; list capped `lessonCount + 2` in payload but `take(lessonCount)` on display filter.
- NEXT_TEST: always "Toetsinformatie niet beschikbaar" (no test data exists in current models).
- REFRESH_STATUS: syncError or lastSyncMillis>0 "Rooster bijgewerkt" else "Nog niet gesynchroniseerd"; stale when lastSyncMillis==0 or older than 6 hours.
- Optional homework line appended to secondary when showHomework: "Huiswerk: title · dueDate".
- Source label "Demorooster" when response.source contains "demo"/"mock", else "Somtoday"; `updated` = "source · bijgewerkt HH:mm" / "opgeslagen".
- Stale logic duplicated in REFRESH_STATUS branch and final copy.

### Widget refresh on sync
`PhoneTimetableRepository.refresh()` calls `SomWearGlanceWidget().updateAll(appContext)` inside try/catch, logging failures as "Timetable cache updated, but widget refresh failed".

### Widget Config Activity
`WidgetConfigActivity` (exported, label "Widget instellen") is launched from the phone settings/widgets page with `AppWidgetManager.EXTRA_APPWIDGET_ID`; config store per widget id (`WidgetConfigStore.get(context, widgetId).type`).

## Scheduling sync failures
`TimetableSyncWorker.doWork()`: on failure posts `ScheduleRefreshNotifications.showFailure(applicationContext, detail)` and returns `Result.retry()`. `CancellationException` rethrown (WorkManager cancellation contract).

## Sync Scheduler
- `SyncScheduler.isEnabled(context)` reads `timetable-sync-settings` prefs `auto_sync_enabled` (default true).
- `schedule(context)`: `PeriodicWorkRequestBuilder<TimetableSyncWorker>(6, TimeUnit.HOURS)` with `NetworkType.CONNECTED` constraint, unique work name `"timetable-sync"`, `KEEP` policy; cancels when disabled.
- `setEnabled(context, enabled)`: persists toggle; schedules or cancels accordingly.
- `MainActivity.onCreate` calls `SyncScheduler.schedule(this)` every launch.

## Refresh Schedule Receiver
`RefreshScheduleReceiver` (exported=false) handles `ACTION_REFRESH_SCHEDULE`; shows queued notification and enqueues `WidgetRefreshQueue` refresh.

Note: `WidgetRefreshQueue` is referenced in `ScheduleRefreshNotifications.kt` but not defined in the current source tree — see Known Issues.