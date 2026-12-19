# Web settings

The settings page includes appearance, language, schedule-profile, account-status, notification-preference, and profile-picture controls.

## Account and notifications

The account panel identifies the current source as demo data and states that no school account is connected. Sign-in remains unavailable until provider authentication and synchronization are implemented; the login screen makes this limitation explicit.

Notification options are saved in browser `localStorage` as `kuro.notificationPreferences`. They cover lesson lead time, break reminders, timetable changes, and a daily reminder time. These controls store preferences only: KURO does not yet request notification permission or send/schedule notifications. Delivery depends on later provider integration and platform support.

## Profile picture

The selected PNG, JPEG, or WebP image is resized to at most 512 pixels on its longest side, converted to JPEG, and saved in browser `localStorage` as `kuro.profileImage`. The original upload is limited to 8 MB and the stored image is size-bounded. This image is local to this browser profile and device; it is not uploaded or synchronized. Users can replace or remove it in Settings.
