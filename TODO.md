# KURO TODO

## Web

- [x] Rebuild the presentation layer while preserving the React, data, provider, and asset foundations.
- [x] Replace the application shell and navigation with the new Material 3 Expressive layout.
- [x] Replace the schedule presentation with a rebuilt day and week experience.
- [x] Replace the settings and themes presentation with the new cohesive interface.
- [x] Replace direct mock-provider import in `useSchedule` with provider abstraction/registry.
- [x] Implement desktop week grid.
- [x] Implement mobile one-day and weekly views.
- [x] Implement overlap layout for simultaneous appointments.
- [x] Add deterministic mock fixtures for changed, cancelled, added, and overlapping lessons.
- [ ] Improve timetable loading, error, stale, and empty states.
- [x] Add provider-aware query keys and range-based schedule fetching.
- [ ] Add system theme selection and seed-color configuration.
- [ ] Add account and provider status settings.
- [ ] Add notification settings UI.
- [ ] Add automated component and integration tests.
- [ ] Add accessibility and keyboard-navigation checks.

## Schedule providers

- [ ] Verify current Somtoday OAuth/PKCE parameters and callback behavior.
- [ ] Decide whether the web Somtoday flow requires a backend/proxy and document it.
- [ ] Verify the Zermelo token endpoint and authorization-code parameters against real responses.
- [ ] Document Zermelo `appointments`, `liveschedule`, cancellation, replacement, and version behavior.
- [ ] Implement provider-independent normalized lesson mapping.
- [x] Define common provider identity, capability, connection-state, and range-fetch contracts.
- [ ] Add provider selection and independent cache keys.
- [ ] Implement offline schedule caching and stale-data indicators.
- [ ] Implement secure credential storage and re-link flows.
- [ ] Add provider request/response fixtures and tests.

## Themes

- [ ] Document the existing legacy Somtoday theme JSON format.
- [ ] Create a versioned KURO theme schema.
- [ ] Separate JSON configuration themes from CSS-only themes.
- [ ] Add JSON validation and safe import.
- [ ] Build theme library metadata and previews.
- [ ] Credit Somtoday Mod and preserve existing assets.
- [ ] Implement manual seed-color and Material 3 generation.
- [ ] Add image-based color generation.
- [ ] Add JSON/CSS import and export.
- [ ] Add community theme contribution validation.

## Android

- [ ] Scaffold the native Kotlin/Compose application.
- [ ] Integrate normalized providers and Android secure storage.
- [ ] Implement settings and notification permissions.
- [ ] Implement lesson and timetable widgets.
- [ ] Implement widget configuration format and preview.
- [ ] Document Android refresh throttling.
- [ ] Implement data sharing with Wear OS.

## Wear OS

- [ ] Confirm target Wear OS versions and Galaxy Watch4 compatibility.
- [ ] Scaffold the native Wear application.
- [ ] Implement next-lesson and timetable Tiles.
- [ ] Add local schedule caching and stale-data status.
- [ ] Investigate watch-face support and compatibility.
- [ ] Implement companion-phone customization.
- [ ] Keep provider credentials off the watch.

## Documentation

- [ ] Add clean web setup and build instructions.
- [ ] Document provider authentication facts and assumptions.
- [ ] Document theme schema and contribution process.
- [ ] Add Android and Wear OS setup when implemented.
- [ ] Preserve third-party and license notices.
- [ ] Add contribution guidelines.

## Infrastructure

- [ ] Install or document the required Node.js toolchain for clean builds.
- [ ] Add a test runner only when testable behavior exists.
- [ ] Add CI for build, tests, and formatting.
- [ ] Add generated or manually maintained license/third-party notice output.

## Known bugs and uncertainties

- [ ] Confirm why Node/npm is missing from the current Windows PATH.
- [ ] The current mock provider has no weekend state transitions beyond empty days.
- [ ] The timetable currently assumes one appointment per period and no overlaps.
- [ ] The current theme mode only supports explicit light/dark, not system mode.
- [ ] Zermelo developer documentation link in the original requirements returns 404 and needs a replacement or verification source.
- [ ] Somtoday official and community API behavior must be checked before implementation.
