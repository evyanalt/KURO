# Web settings

The settings page includes appearance, language, schedule-profile, account-status, notification-preference, and profile-picture controls.

## Account and notifications

The account panel identifies the current source as demo data and states that no school account is connected. Sign-in remains unavailable until provider authentication and synchronization are implemented; the login screen makes this limitation explicit.

Notification options are saved in browser `localStorage` as `kuro.notificationPreferences`. They cover lesson lead time, reminders before a profile-defined break ends, break-end reminders, timetable changes, and a daily reminder time. KURO asks for platform permission only after the user selects **Enable notifications**.

When permission is granted and Somtoday or Zermelo is connected, KURO schedules lesson, break, and daily reminders from the provider timetable for the current day through 21 days ahead. It reconciles pending notifications when the timetable, selected schedule profile, or notification preferences change. The first successful timetable read establishes a baseline; later provider updates can notify about changed days. Notification schedules and change fingerprints stay on the device and contain no credentials.

Android uses local notifications, which can be delivered while KURO is closed. Android may delay alarms unless the user also allows exact alarms in the app settings; the separate **Allow precise reminders** action opens that system setting. On the web, reminders use browser notifications and timers and only work while KURO remains open in a supported browser tab. Browser notifications do not provide server push or reliable closed-tab delivery. A denied permission must be changed in browser or Android system settings. Reminders are not generated for the demo provider or cancelled lessons.

## Profile picture

The selected PNG, JPEG, or WebP image is resized to at most 512 pixels on its longest side, converted to JPEG, and saved in browser `localStorage` as `kuro.profileImage`. The original upload is limited to 8 MB and the stored image is size-bounded. This image is local to this browser profile and device; it is not uploaded or synchronized. Users can replace or remove it in Settings.

## Android system colors

On Android, Settings offers **Use dynamic system colors**. When enabled on Android 12 or later, KURO requests the device's Material 3 light and dark color schemes and applies the one matching KURO's current light/dark appearance. The preference is stored locally as `kuro.systemColors`. If system colors are unsupported or cannot be read, KURO uses the saved KURO seed color instead. The option does not change the appearance setting (light, dark, or system), and system colors refresh when KURO returns to the foreground.
