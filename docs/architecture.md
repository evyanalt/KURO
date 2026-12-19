# KURO technical architecture

## System overview

KURO is a cross-platform timetable ecosystem. The web, Android, and Wear OS applications are independent frontends connected by compatible data models and provider contracts, not by forced source sharing:

- Web: React, TypeScript, Vite, React Router, TanStack Query, CSS variables.
- Android: Kotlin, Jetpack Compose, Material 3, Android Glance for widgets.
- Wear OS: Kotlin, Wear Compose, Tiles, and a separately validated watch-face implementation.

The repository starts with a web application prototype. Android and Wear OS are deferred until the web schedule, provider contracts, and shared schemas are stable.

For the detailed provider, normalization, cache, Wear OS, cloud, and migration proposal, see [Provider, cache, and synchronization architecture](provider-sync-architecture.md).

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

The future monorepo may add `apps/`, `packages/`, and `providers/` boundaries, but it should not duplicate TypeScript or Kotlin just to mirror a conceptual diagram.

## Web runtime

`index.html` mounts the Vite application. `src/main.tsx` creates the TanStack Query client, preferences provider, and browser router.

Routes are:

- `/schedule`: one-day timetable prototype.
- `/themes`: theme page placeholder.
- `/settings`: language and light/dark appearance.
- `/login`: account/provider linking placeholder.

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

`src/providers/types.ts` defines the schedule-provider contract. `src/providers/registry.ts` is the UI-facing lookup boundary; only the mock provider is currently registered. Provider modules should own:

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

The mock provider is explicitly identified by `providerId: 'mock'` and account `demo-account`. Real Somtoday and Zermelo providers are not registered and do not perform network authentication.

### Adding a provider

1. Implement `ScheduleProvider` from `src/providers/types.ts`.
2. Return `ProviderResult<T>` for every supported schedule or homework operation.
3. Keep provider API fields and raw response parsing inside the provider adapter.
4. Map provider records into `ScheduleDay`, `Lesson`, and `HomeworkSnapshot`.
5. Use one stable provider/account record ID and expose provider-specific IDs through `providerReference` or provider assignment IDs.
6. Declare supported capabilities explicitly; omit unsupported operations instead of fabricating behavior.
7. Register the provider in `src/providers/registry.ts` only after fixtures and normalization tests pass.
8. Use `TimetableRepository` for caching and stale fallback rather than storing provider payloads in React state.

### Somtoday

Somtoday integration is community-documented rather than officially documented. It needs verification of OAuth/PKCE behavior, school selection, callback behavior, API mappings, refresh behavior, and web/native security constraints.

Native credentials must remain in platform-secure storage. Never place refresh or access tokens in application URLs or committed files.

### Zermelo

Zermelo uses its school portal external-application linking flow. The implementation must verify authorization-code exchange parameters, bearer usage, endpoint variants, and appointment version semantics against real API responses.

Linking codes and access tokens must never be logged. Provider credentials require secure storage and a re-link path.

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

The web implementation supports persisted light/dark/system appearance and a saved accent seed color. Material Color Utilities generates a Material 3 light/dark scheme from that seed; semantic primary, secondary, tertiary, error, surface, outline, and container roles drive the application styling. Android wallpaper-derived dynamic colors are planned as a separate mobile setting, with the saved KURO seed color as a fallback.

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

Long-lived provider credentials must never be sent to Wear OS. The watch keeps only synchronized timetable/configuration data and shows stale status when refreshes are unavailable.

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

Not implemented:

- Real provider authentication or API calls.
- Android and Wear OS applications.
- Notifications.
- Widget and watch-face implementations.
- Calendar-date-specific special schedules and cross-device profile synchronization.
