# Wear OS setup

## Current scope

The initial Wear OS app is a standalone Wear Compose application in `android/wear`. It fetches a 14-day Somtoday timetable directly from the watch and caches the normalized snapshot for offline viewing. The first target is Wear OS 3 / API 30 and newer; the app has been verified on a physical Galaxy Watch4 (SM-R860, API 36).

Somtoday login and account settings remain in the Android phone app. The phone provisions the account refresh credential and the active KURO accent palette to the paired watch through the Wear Data Layer. The watch stores the credential encrypted with its own Android Keystore key, refreshes access tokens locally, and makes timetable API requests directly to Somtoday. Once provisioned, the watch needs its own Wi-Fi or mobile-data internet connection, but does not need the phone connected for timetable fetches.

## Device verification

The phone successfully provisioned the account to the watch, and the watch fetched and displayed a fresh timetable. A second live refresh succeeded with the phone's Bluetooth disabled while the watch remained on Wi-Fi. The watch rotated its refresh credential and the phone accepted the update. The phone remained powered on and connected to Wi-Fi during that test, so a fully powered-off-phone test has not been performed.

The phone also sends refreshed credentials when its token changes. When the watch rotates a refresh token, it stores the new value locally and sends it back to the phone; this return path was verified on the Galaxy Watch4, including with phone Bluetooth disabled. Avoid refreshing on both devices at the same time: provider-side refresh-token rotation can make concurrent refreshes conflict.

## Build

From the repository root, with Android SDK and Java 21 or newer configured:

```sh
cd android
./gradlew :wear:assembleDebug
```

The debug APK is written to `android/wear/build/outputs/apk/debug/wear-debug.apk`. Install the phone and watch apps, pair the devices, sign into Somtoday in the phone app, then open KURO on the phone to provision the account if the watch was not connected during sign-in. On the watch, tap **Ververs** to fetch the timetable. Open **Instel.** on the watch to choose lesson reminders and a color theme. To add a Tile, swipe through the watch-face carousel to **Add tiles**, then choose **KURO: volgende les** or **KURO: komende lessen**.

## Current limitations

- The watch fetches the timetable manually. Tiles and lesson reminders use the locally cached timetable and do not fetch from Somtoday in the background. Lesson reminders are scheduled with WorkManager and may be delayed by Wear OS battery optimizations; they require notification permission on Android 13 and newer. The watch settings offer a reminder toggle and 5, 10, 15, or 30 minute lead time. Break, daily, and timetable-change notifications are not implemented on the watch.
- The **Volgende les** Tile emphasizes the next lesson's room. The **Komende lessen** Tile shows up to three upcoming lessons and their rooms. Both open the watch app when tapped.
- Phone theme changes sync the active primary, on-primary, secondary, and tertiary colors to the watch. The settings page can follow the phone palette or use local Lavender, Ocean, and Sunset accents; the selected palette is used in both the app and Tiles. The watch keeps its dark background and surfaces for round-screen readability.
- Timetable snapshots are app-private on the watch, but are not encrypted at rest. The refresh credential is encrypted with Android Keystore.
- If the watch is disconnected when the phone logs out, the phone cannot deliver the disconnect message immediately; the watch credential is cleared when that message is next delivered.
- Refresh-token rotation is synchronized best-effort across the Wear Data Layer. Concurrent refreshes on phone and watch may conflict.

## Implementation outline

- `:wear` reuses `:core` normalized timetable models and the `:somtoday` provider adapter.
- `WearAccountStore` validates the provisioned account, encrypts its refresh credential with an Android Keystore AES-GCM key, and caches timetable snapshots.
- `WearThemeStore` persists the validated phone palette and updates the active watch color scheme.
- `WearNotificationSettingsStore` keeps watch-local reminder preferences; `WearLessonReminderWorker` schedules lesson notifications from the cached timetable.
- `WearScheduleRepository` refreshes the access token and calls Somtoday directly using the watch's network.
- The phone sends the credential after account changes, resends the active palette when it changes or the phone app opens, and accepts rotated refresh credentials from the watch.
