# SomWear Documentation Index

This directory holds legacy documentation for the **SomWear** Android + Wear OS project (package `com.evyan.somwearos`), built with Jetpack Compose, Kotlin, and Material3.

## Contents

| File | Description |
|---|---|
| `overview.md` | High-level overview, features, and system flow |
| `architecture.md` | Module structure, data flow, design patterns |
| `authentication.md` | OAuth 2.0 + PKCE flow, callback validation, token storage |
| `timetable-system.md` | Data models, API parsing, planner utilities, cache, Wear sync |
| `homework-system.md` | Homework endpoints, parsing, filtering, warnings |
| `offline-mode.md` | Demo mode, connected mode, graceful degradation |
| `notifications.md` | Notification channel, failure/success/queued flow, widgets |
| `build-dependencies.md` | Version catalog, plugin catalog, module dependency lists |
| `known-issues.md` | Architectural caveats, missing code, troubleshooting |

## Quick Start for Developers

1. **Build setup**: Check `gradle/libs.versions.toml` for dependency versions; modules use `build.gradle.kts` with Kotlin DSL.
2. **Auth flow**: Starts at `AuthScreen` → `SomtodayAuthClient.authorizationUrl()` → Custom Tabs → `OAuthCallbackActivity` → `completeCallback()`.
3. **Data fetch**: `PhoneTimetableRepository` → `SomtodayApiClient` → Somtoday REST endpoints (`/rest/v1/afspraken`, homework variants).
4. **Local cache**: SharedPreferences `timetable-cache` with mode-specific keys (`response_demo`, `response_connected`).
5. **Periodic sync**: `SyncScheduler` queues `TimetableSyncWorker` every 6h; failures show `ScheduleRefreshNotifications`.
6. **Wear OS**: Tap "Ververs" on watch to send `/refresh` message to phone; local snapshot serves watch UI.

## Legacy Context

These documents were created from an audit of the existing source tree. They describe current behavior, not necessarily intended architecture. Treat them as a reference for maintaining, refactoring, or porting this codebase.
