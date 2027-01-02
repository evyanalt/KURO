# KURO technical architecture

## System overview

KURO is a cross-platform timetable ecosystem. The web, Android, and Wear OS applications are independent frontends connected by compatible data models and provider contracts, not by forced source sharing:

- Web: React, TypeScript, Vite, React Router, TanStack Query, CSS variables.
- Android: Kotlin provider/storage services with a Capacitor shell that bundles the shared React UI. Native widgets remain future work.
- Wear OS: Kotlin, Wear Compose, Tiles, and a separately validated watch-face implementation.

The repository contains a mature web prototype, native Android foundation, and an initial standalone Wear OS app. Web and Android keep platform-appropriate code while aligning normalized JSON contracts; the Kotlin modules are not a Kotlin Multiplatform rewrite of the TypeScript web application.

For the detailed provider, normalization, cache, Wear OS, cloud, and migration proposal, see [Provider, cache, and synchronization architecture](provider-sync-architecture.md). Current Wear OS build and provisioning instructions are in [Wear OS setup](setup/WEAR_OS.md).

## Repository layout

The current web repository uses this layout:

- `src/App.tsx`: route composition.
- `src/main.tsx`: application bootstrap and providers.
- `src/components/layout/`: responsive navigation and application shell.
- `src/components/schedule/`: timetable presentation components.
- `src/components/common/`: shared placeholders and utility components.
- `src/pages/`: route-level pages.
- `src/hooks/`: React Query and application hooks.
- `src/models/`: provider-independent timetable data types.
- `src/models/scheduleProfile.ts`: cross-platform school-day structure model.
- `src/providers/`: provider contracts and provider implementations.
- `src/providers/ScheduleProfilesProvider.tsx`: browser persistence for selected and custom profiles.
- `src/lib/`: formatting, translations, and temporary mock data.
- `src/lib/scheduleProfiles.ts`: profile parser, validator, built-in template, and schedule calculations.
- `src/styles/`: semantic theme tokens and application CSS.
- `themes/somtoday/`: existing community theme assets for the Somtoday Mod.
- `media/brand/` and `public/assets/`: KURO brand assets.
- `docs/`: project requirements, architecture, setup, and roadmap.

The Android project is under `android/`:

- `android/core/`: normalized Kotlin models, serialization, and provider contracts.
- `android/somtoday/`: platform-neutral Somtoday API client and parser.
- `android/app/`: Capacitor host, Android HTTP transport, OAuth callback, secure credential storage, local snapshot repository, and scheduled refresh.
- `android/app/src/main/kotlin/com/evyan/kuro/nativebridge/`: narrow Capacitor bridge for normalized snapshots and safe account actions.
- `capacitor.config.ts`: local Vite asset directory and Android app identity.

The future monorepo may add `apps/`, `packages/`, and `providers/` boundaries, but it should not duplicate TypeScript or Kotlin just to mirror a conceptual diagram.

## Web runtime

`index.html` mounts the Vite application. `src/main.tsx` creates the TanStack Query client, preferences provider, native lifecycle integration, and browser router. The same build is bundled locally in the Android APK; the browser continues to run independently.

Routes include:

- `/schedule`: day and week timetable views.
- `/homework` and `/grades`: local schoolwork tools, with native Somtoday homework displayed separately on Android.
- `/themes` and `/settings`: theme and preference workflows.
- `/login`: provider selection and native Android Somtoday account connection.

The shared layout owns desktop sidebar and mobile bottom navigation.

## Schedule model

The normalized model currently lives in `src/models/schedule.ts`. It is intentionally display-oriented and must eventually become provider-neutral:

- Stable lesson or appointment identifier.
- Start/end timestamps or local date/time values.
- Subject, teacher, room, and group arrays.
- Normal, changed, cancelled, and added status.
- Optional note, remark, and content.
- Provider source and provider-specific metadata.

Each provider must map its API response into this model. The UI must not import Somtoday or Zermelo response types.

Overlapping appointments require a layout calculation that assigns horizontal columns rather than relying on one lesson per time slot. Layout should include multiple simultaneous appointments, unusual spans, missing fields, free periods, and cancelled or replaced events.

## Provider architecture

`src/providers/types.ts` defines the web schedule-provider contract. `src/providers/registry.ts` is the web UI-facing lookup boundary. The mock provider is the default; Somtoday API support is registered, but web authorization remains unavailable pending a verified browser callback and secure credential boundary. Provider modules should own:

- Authentication and credential lifecycle.
- API endpoint access.
- Response validation and normalization.
- Cancellation/replacement handling.
- Cache reads and writes.
- Refresh and re-link behavior.
- Provider-specific capabilities.

The UI is not a provider. `useSchedule` resolves providers through the registry and keeps provider identity in TanStack Query keys. `useScheduleRange` requests a date range when supported and otherwise composes day requests. The mock provider currently demonstrates both day and range fetching. Somtoday and Zermelo are not registered until their implementations and connection behavior exist.

### Provider boundary

Supported providers are independently selectable. Both may exist in settings, and the future data layer may support later simultaneous-provider selection. Until merge semantics are verified, do not merge timetable sources without clear source tracking and conflict rules.

### Implemented foundation modules

- `src/models/schedule.ts`: provider-independent timetable and snapshot compatibility types.
- `src/models/homework.ts`: provider-independent homework snapshot types.
- `src/providers/types.ts`: provider capabilities, authentication state, account, standardized provider errors, and success/error result types.
- `src/providers/repository.ts`: provider-independent cache-first timetable and homework operations.
- `src/providers/cache.ts`: browser local-storage cache with per-provider, per-account, per-day records and account invalidation.
- `src/lib/mockScheduleProvider.ts`: realistic demo provider implementing the shared contract.
- `src/lib/timetableCodec.ts`: versioned snapshot serialization and validation.

The mock provider is explicitly identified by `providerId: 'mock'` and account `demo-account`. The web mock provider is the default. Somtoday exposes its API foundation and provider registration, but does not offer a verified browser login. Zermelo remains unimplemented.

### Adding a provider

1. Implement `ScheduleProvider` from `src/providers/types.ts`.
2. Return `ProviderResult<T>` for every supported schedule or homework operation.
3. Keep provider API fields and raw response parsing inside the provider adapter.
4. Map provider records into `ScheduleDay`, `Lesson`, and `HomeworkSnapshot`.
5. Use one stable provider/account record ID and expose provider-specific IDs through `providerReference` or provider assignment IDs.
6. Declare supported capabilities explicitly; omit unsupported operations instead of fabricating behavior.
7. Register the provider in `src/providers/registry.ts` only after fixtures and normalization tests pass.
8. Use `TimetableRepository` for caching and stale fallback rather than storing provider payloads in React state.

Schedule queries seed their initial view from cached days and refresh in the background. Cached data is labeled as a local copy that has not synced yet until a successful provider refresh replaces it.

### Somtoday

Somtoday integration is community-documented rather than officially documented. It needs verification of OAuth/PKCE behavior, school selection, callback behavior, API mappings, refresh behavior, and web/native security constraints.

Native credentials must remain in platform-secure storage. Never place refresh or access tokens in application URLs or committed files.

### Zermelo

Zermelo uses its school portal external-application linking flow. The implementation must verify authorization-code exchange parameters, bearer usage, endpoint variants, and appointment version semantics against real API responses.

Linking codes and access tokens must never be logged. Provider credentials require secure storage and a re-link path.

## Android implementation

The Android modules keep provider logic independent of UI and storage:

- `:core` owns the Kotlin representation of lessons, timetable/homework snapshots, provider results, and errors. ISO dates and instants are tested through the versioned snapshot codec.
- `:somtoday` implements the provider contract using a suspendable `SomtodayTransport` and `SomtodayTokenProvider`. It resolves the student, fetches timetable and homework independently, handles pagination/errors, and maps responses to the normalized core models.
- `:app` implements HTTP using `HttpURLConnection`, authorization-code PKCE using AppAuth, AES-GCM encryption of refresh credentials with Android Keystore keys, an app-private local snapshot cache, and six-hour WorkManager refreshes. Access tokens remain in memory.
- `MainActivity` hosts Capacitor locally. `SomtodayBridgePlugin` exposes connection status, normalized timetable/homework snapshots, refresh, connect/disconnect, safe callback errors, and system-bar color. It does not expose credentials or raw provider API payloads.
- `src/providers/capacitor/nativeSomtodayProvider.ts` implements the existing TypeScript provider contract over that bridge only on Android. Browser selection remains on its existing provider registry path.
- Android homework is rendered as a separate read-only Somtoday section; it does not get merged into the local editable homework list or receive fabricated deadlines.

The native UI currently requires the user to enter a school tenant UUID. The user has confirmed a real account can sign in and retrieve timetable/homework through the native provider; callback registration conditions and wider device/environment coverage still need release verification.

### Capacitor UI and security boundary

`npm run android:sync` builds `dist/` and copies it into the Android app assets. No hosted website is needed at runtime. The Kotlin bridge uses the native repository and sends only status, cache metadata, and normalized snapshots; long-lived credentials and PKCE state remain in app-private Keystore-backed storage. The UI can request a school UUID/name for native sign-in, refresh a bounded date range, and disconnect. Links to external HTTP(S) pages use Android Custom Tabs. Android back navigation uses React Router history before exiting the app.

Browser builds do not require a native plugin and continue to use the normal browser router and existing web provider behavior.

The Android model implementation is separate Kotlin code, not shared compiled code with TypeScript. Both sides use the same normalized concepts and ISO serialization; fixture/schema parity should be strengthened before adding another live native provider.

The local Android cache keeps timetable and homework in separate records. A successful resource refresh is persisted even when the other resource fails; failed refreshes retain the last snapshot for offline display. Snapshot data is app-private but not encrypted. Phone credentials and OAuth pending state are Keystore-key-encrypted. After phone sign-in, the refresh credential is provisioned to the paired Wear app through the Wear Data Layer and stored using the watch's Android Keystore; the watch then refreshes directly with Somtoday and keeps normalized timetable snapshots locally.

## Schedule fetching and caching

TanStack Query supplies schedule query state for the web application. The implemented foundation adds:

- A provider-independent `TimetableRepository`.
- Per-provider, per-account, per-day browser cache records.
- Cache-first day and range reads.
- Explicit `fresh`, `stale`, and `unavailable` results.
- Cached fallback after provider refresh failures.
- Independent homework cache snapshots and refresh operations.
- Provider-level standardized success/error results.
- Mock timetable and homework data for the same contract used by future providers.

The production provider implementation should still add:

- Range-based schedule queries.
- Provider-specific retry and throttling policies.
- Cancellation and replacement checks.
- Independent provider query keys.
- Deduplicated notifications and refreshes.

Android and Wear OS use their native storage and synchronization mechanisms.

## Theme and design system

`src/styles/index.css` defines semantic CSS roles for surface, container, primary, text, outline, error, and warning colors. Components must use these roles instead of hardcoded presentation colors.

The web implementation supports persisted light/dark/system appearance and a saved accent seed color. Material Color Utilities generates a Material 3 light/dark scheme from that seed; semantic primary, secondary, tertiary, error, surface, outline, and container roles drive the application styling. On Android, a separate local setting can instead request the OS-provided Material 3 light/dark dynamic color schemes (Android 12+), with the saved KURO seed color as a fallback.

Somtoday theme assets are separate from KURO application themes:

- JSON themes contain configuration and are data only.
- CSS themes contain styling and may be copied by the user.
- Imported JSON must be schema-validated.
- Theme files must never execute JavaScript.
- External assets require validation and local attribution.

The existing `themes/somtoday/` assets preserve Nord and Vesper theme work and must not be overwritten or silently reformatted. Each theme has a small versioned `theme.json` manifest; the large legacy JSON bundles are intentionally not loaded into the browser bundle. ZIP packages contain only `theme.json`, `light.css`, and `dark.css`, with strict path, metadata, and size validation. Imported packages persist in local storage. Theme details provide CSS copy/download for Somtoday Mod and ZIP export; their CSS is never injected into KURO. Applying a theme in KURO applies its seed accent through KURO's Material 3 generator.

KURO application themes use the separate `kuro-application-theme.schema.json` format and `src/lib/kuroTheme.ts` validator. The builder edits full light/dark Material 3 color-role maps and optional raster backgrounds, which persist as the active web appearance via `PreferencesProvider`. Saved/imported KURO theme documents persist separately through `ThemeLibraryProvider` and are listed apart from bundled presets. Somtoday Mod packages and KURO application themes remain separate formats and targets.

## Schedule Profiles

Schedule Profiles are provider-independent definitions of lesson periods and breaks. The versioned JSON Schema is in `docs/schemas/schedule-profile.schema.json`; runtime validation, parsing, serialization, weekday lookup, schedule span calculation, and conflict detection are in `src/lib/scheduleProfiles.ts`.

The Settings page loads the static community index and validates each profile. The selected profile ID and custom/imported profiles persist in browser local storage. A profile can inform period names, exact break labels, and visible mismatch warnings; it never replaces actual provider appointment times. The editor supports weekday-specific schedules but not date-specific special days. Native platform storage/synchronization is not implemented yet.

## Localization

`src/lib/translations.ts` provides Dutch and English keys. Dutch is the default and all interface copy must use translation keys. Dates and times use the selected locale. Provider lesson names and personal timetable data are not translated.

## Platform boundaries

Android remains native for authentication, notifications, widgets, and secure storage. Wear OS remains native for Tiles and watch compatibility. They consume normalized timetable and configuration schemas, but do not share React UI code.

Phone login and account settings remain phone-managed. The paired watch receives the refresh credential through the Wear Data Layer and encrypts it with its own Keystore key; direct Somtoday timetable requests no longer require a connected phone. The watch retains a local normalized snapshot and labels it as an offline copy until a successful watch-side refresh. Watch Tiles, automatic refresh, physical-device verification, and notifications are not yet implemented.

## Current implementation status

Implemented:

- Responsive web shell.
- Rebuilt Material 3 Expressive presentation layer.
- Desktop rail and mobile bottom navigation.
- Dutch and English interface strings.
- Light and dark appearance.
- Mock schedule provider.
- Provider-independent normalized timetable, homework, snapshot, result and error types.
- Cache-first `TimetableRepository` with per-provider/per-account/per-day browser cache entries.
- Mock timetable and homework provider with changed, cancelled, added, overlapping and empty states.
- Somtoday API foundation with OIDC discovery-compatible endpoints, PKCE helpers, strict callback validation, access/refresh token lifecycle, pagination, response parsing and independent homework warnings.
- Somtoday provider registration; browser connection remains intentionally blocked until a verified callback and secure credential boundary exist.
- Fresh, stale and unavailable schedule states in the web schedule experience.
- Timetable serialization and provider/repository/cache tests.
- Provider registry, capability metadata, connection-state contract, and range query boundary.
- Schedule Profile schema, runtime validation, built-in template, and static community catalogue.
- Persistent web profile selection and custom profile editor with live preview and JSON import/export.
- Profile-aware period labels, exact break labels, and provider-time discrepancy warnings.
- Focused parser, validation, serialization, and schedule calculation tests.
- One-day timetable UI.
- Desktop and mobile week timetable controls.
- Horizontal overlap-column assignment for simultaneous appointments.
- Mock added, changed, and cancelled lesson states.
- Basic loading, empty, error, and changed/cancelled lesson states.
- Provider extension interfaces and type placeholders.
- Android `:core`, `:somtoday`, and `:app` Gradle modules with a Compose timetable/homework screen.
- Wear OS `:wear` app with direct Somtoday timetable refresh, Keystore-backed account handoff, and local cache.
- Kotlin snapshot serialization tests, Somtoday adapter tests, PKCE/state/callback-shape helper tests, and a successful debug APK build.
- Android app-private independent timetable/homework caches, manual refresh, and network-constrained periodic refresh.
- Android Keystore-backed AES-GCM storage for refresh credentials and pending login state; access tokens remain memory-only.

Not implemented:

- Verified end-user Somtoday browser or Android authentication, callback registration, and live credential exchange.
- Somtoday school discovery; Android currently requires a tenant UUID.
- Android instrumentation/device tests for credential storage, offline mode, and OAuth callback delivery.
- Wear OS Tiles, automatic refresh, and physical-device verification.
- Notifications.
- Widget and watch-face implementations.
- Calendar-date-specific special schedules and cross-device profile synchronization.
