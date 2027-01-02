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
- [x] Add a little space between consecutive lessons in day and week views.
- [x] Use reduced inner corner radii on adjacent lesson cards in day and week views, keeping their outer corners fuller in the M3 Expressive style.
- [x] Add deterministic mock fixtures for changed, cancelled, added, and overlapping lessons.
- [x] Improve timetable loading, error, stale-data, and empty states, preserving cached lessons after refresh failures.
- [x] Add provider-aware query keys and range-based schedule fetching.
- [x] Add system theme selection that follows OS appearance changes.
- [x] Add persistent seed-color configuration with contrast-aware primary colors.
- [x] Extend context-aware M3 Expressive connected radii across schedule controls, settings cards, and profile lists/editor groups.
- [x] Add account and provider status settings that clearly identify demo data and unavailable sign-in.
- [x] Add persisted notification preference controls for lessons, breaks, changes, and daily reminders.
- [x] Deliver lesson, break, daily, and timetable-change notifications after provider sync with platform permission support.
- [x] Document the local-only settings and notification delivery limitation.
- [ ] Add automated component and integration tests.
- [ ] Add accessibility and keyboard-navigation checks.
- [x] Add user profile picture settings with the notice that it's local only, and does not sync between browsers and devices.
- [x] Add local-first homework tracking with due dates, completion, and notes.
- [x] Add a local gradebook with weighted overall and per-subject averages.
- [x] Fetch and display read-only Somtoday homework and individual numeric grade records on web and Android.
  - [ ] Verify the grade endpoint, result mapping, and weighting against sanitized live Somtoday responses; both documented `Range` pagination and the homework-style `items=0-99` fallback returned empty HTTP 404 responses on the connected test account. Confirm the current endpoint with an authoritative Somtoday API contract.
  - [ ] Add automatic generators for things like "Als ik een ... wil staan moet ik een ... halen"
  - [ ] Add an overview for each subject and the average.
    - [ ] For a graph, use the react bits activity ribbon.
- [x] Add school selector with uuid's so the user doesn't have to find it themselves.
  - [x] Make it also auto-select a schedule profile if it's available for that school.
- [x] Add html tags support in homework, since somtoday returns homework with tags like <p> and <strong>.
- [ ] Get Somtoday's approval for our site's callback.
- [x] Fix settings displaying not connected when connected.
- [x] Add first load setup with things like school.
- [ ] Add animations.
- [ ] Remove all demo things.
- [x] Add info page, accessible via settings.
  - [x] Build info
  - [x] Link to github
  - [x] Link to discord (https://discord.gg/2BMdZQ75Nb)
  - [x] Link to reactbits for components and backgrounds (https://reactbits.dev/)

## Schedule Profiles

- [x] Define a versioned cross-platform Schedule Profile format and machine-readable JSON Schema.
- [x] Validate profile structure, times, period numbers, and overlapping periods/breaks.
- [x] Add an editable generic built-in profile.
- [x] Persist selected and custom profiles in browser storage.
- [x] Add searchable built-in/community/custom profile selection.
- [x] Add custom profile editor for general settings, weekdays, periods, and breaks.
- [x] Add live day timeline preview and school-day duration.
- [x] Add JSON import/export with runtime validation.
- [x] Add static community catalogue and explicitly unverified Harens Lyceum profile based on existing notes.
- [x] Add delete controls for custom profiles only; deleting the selected profile resets selection to the generic preset.
- [x] Add fictional seven-period and weekday-variant mock profiles to exercise profile selection.
- [x] Use profile context for lesson names, matching break labels, and provider-time mismatch hints.
- [x] Add focused tests for parsing, validation, serialization, community catalogue entries, and schedule calculations.
- [x] Add today's current-lesson/break snapshot, countdown to the next provider lesson, and profile-labeled period fallback.
- [ ] Add date-specific special/shortened day schedules.
- [ ] Add profile import/export and synchronization to Android and Wear OS.
- [ ] Add UI persistence tests and accessibility coverage.

## Schedule providers

- [ ] Verify a KURO-registered Somtoday OAuth callback and browser callback custody.
- [x] Implement reusable Somtoday PKCE/state, token refresh, API pagination and response mapping foundations.
- [ ] Complete secure platform credential handoff and live end-user connection.
- [ ] Decide whether the web Somtoday flow requires a backend/proxy and document it.
- [ ] Verify the Zermelo token endpoint and authorization-code parameters against real responses.
- [ ] Document Zermelo `appointments`, `liveschedule`, cancellation, replacement, and version behavior.
- [ ] Implement provider-independent normalized lesson mapping.
- [x] Implement normalized timetable, homework, snapshot, result and provider error foundation types.
- [x] Define common provider identity, capability, connection-state, and range-fetch contracts.
- [ ] Add provider selection and independent cache keys.
- [x] Implement local browser cache foundation and stale-data indicators for the mock provider.
- [ ] Implement secure credential storage and re-link flows.
- [ ] Add provider request/response fixtures and tests.
- [x] Add mock provider, data codec, repository, cache and partial-failure tests.

## Themes

- [ ] Document the existing legacy Somtoday theme JSON format.
- [x] Create a versioned KURO theme package schema with author, name, description, seed color, and fixed Somtoday Mod asset paths.
- [x] Keep the theme JSON manifest separate from Somtoday Mod light/dark CSS assets.
- [x] Add JSON validation and safe theme-package import.
- [x] Add Nord and Vesper theme detail pages with previews and author metadata.
- [x] Import/export theme packages as ZIP files and persist imported themes in browser storage.
- [x] Apply a selected theme's accent to KURO's Material 3 appearance.
- [x] Add copy and download actions for light/dark Somtoday Mod CSS, clearly labeled for that target.
- [x] Use connected M3 Expressive corner radii across theme detail previews and grouped actions.
- [x] Credit the existing theme author and preserve the original CSS assets.
- [x] Generate a full Material 3 light/dark scheme from the saved seed color and apply its semantic roles throughout the web app.
- [x] Add manual and image-based KURO seed-color generation.
- [x] Add KURO application-theme JSON import/export and light/dark CSS export.
- [x] Import safe KURO Material 3 CSS variables into the theme builder.
- [x] Save/import custom KURO themes persistently and list them separately from presets.
- [x] Generate Somtoday Mod light/dark ZIP packages from the active KURO palette.
- [x] Add Matugen templates, setup instructions, and separate AI prompts for KURO and Somtoday Mod themes.
- [ ] Add standalone Somtoday Mod CSS import.
- [ ] Add community theme contribution validation.
- [x] Create the first web theme builder with generated and editable Material 3 colors, image backgrounds, previews, import/export, and apply-to-KURO.
- [ ] Import somtoday themes from the somtoday themes repo (https://github.com/evyanalt/Somtoday-Themes)
- [ ] Fix the settings blocks having incorrect border radiusses.
- [ ] Make the theme builder and theme details pages use the same preview.

## Android

- **Discontinued:** Android live wallpapers — the app cannot reproduce the React/WebGL animated backgrounds with sufficient native parity.
- [ ] Scaffold the native Kotlin/Compose application.
- [ ] Integrate normalized providers and Android secure storage.
- [x] Add Wear OS account handoff and watch-originated refresh-token updates over the Wear Data Layer.
- [x] Implement notification settings and Android permission handling.
- [x] Add a setting to enable/disable Android dynamic system wallpaper colors where supported, with the KURO seed color as fallback.
- [x] Implement lesson and timetable widgets.
- [ ] Implement widget configuration format and preview.
- [x] Document Android refresh throttling.
- [ ] Implement data sharing with Wear OS.
- [ ] Fix downloading and exporting themes.

## Android friend alpha release

- [ ] Confirm the alpha scope, supported Android versions/devices, and known provider limitations.
- [x] Export the approved KURO app mark from the Figma design as a square transparent PNG and generate Android adaptive, legacy, and themed launcher icons.
- [ ] Review the alpha's privacy/data handling and prepare a short tester notice and feedback form; warn that timetable cache data is app-private but not encrypted.
- [x] Verify Somtoday sign-in/callback and Zermelo linking/timetable behavior on real test devices; label any unverified provider flow as experimental.
- [x] Create a long-lived Android release signing key outside the repository, back it up securely, and configure the local ignored `android/keystore.properties`.
- [x] Add Gradle release signing configuration that keeps signing credentials out of tracked files and refuses unsigned release APK/AAB tasks.
- [x] Choose the alpha version name and increment Android `versionCode` before producing the first signed APK.
- [x] Run web and Android tests, build the release APK, verify its signature, and install it on a clean test device.
- [x] Test upgrading over a previous alpha build signed with the same key; record a SHA-256 checksum for the APK.
- [x] Share the APK, checksum, install/update guidance, limitations, and feedback instructions with invited friends only.
- [ ] Collect bug reports without asking testers to send passwords, linking codes, OAuth codes, or provider tokens; prioritize fixes and increment `versionCode` for each follow-up APK.
- [x] Keep the signing key and passwords backed up; never commit or send them with the APK.
- [ ] Update release notes and project status after the alpha feedback cycle.

## Wear OS

- [x] Scaffold a standalone native Wear Compose application (min API 30).
- [x] Fetch Somtoday timetable directly from the watch using the shared Kotlin provider adapter after phone sign-in.
- [x] Encrypt the watch refresh credential with Android Keystore and cache normalized timetable snapshots locally.
- [x] Show offline cached timetable data when a watch refresh fails.
- [x] Install the watch app on a physical Galaxy Watch4 (SM-R860, API 36) and verify standalone Wi-Fi and Somtoday host reachability.
- [x] Verify phone-to-watch account handoff, live timetable fetch, and token rotation on a physical Galaxy Watch4; a live refresh also succeeded with phone Bluetooth disabled (the phone remained powered on and connected to Wi-Fi).
- [x] Implement next-lesson and timetable Tiles.
- [x] Add watch-local lesson reminders and notification permission controls.
- [x] Add a watch settings page with synced-phone and local color themes.
- [ ] Investigate watch-face support and compatibility.
- [ ] Add watch background refresh.
- [ ] Define and implement additional companion-phone customization controls.

## Documentation

- [ ] Add clean web setup and build instructions.
- [ ] Document provider authentication facts and assumptions.
- [ ] Document theme schema and contribution process.
- [ ] Add a school-data contribution guide explaining the registry structure, aliases, and provider portal fields, and how anyone can propose updates for their school.
- [x] Document the initial Wear OS build, account handoff, direct fetch, and current limitations.
- [ ] Preserve third-party and license notices.
- [ ] Add contribution guidelines.
- [ ] Add note that people can open issues for things like new schools.

## Infrastructure

- [ ] Install or document the required Node.js toolchain for clean builds.
- [x] Add Vitest for profile parsing, validation, serialization, and calculation tests.
- [ ] Add CI for build, tests, and formatting.
- [ ] Add generated or manually maintained license/third-party notice output.

## Known bugs and uncertainties

- [ ] Confirm why Node/npm is missing from the current Windows PATH.
- [ ] The current mock provider has no weekend state transitions beyond empty days.
- [ ] The provider timetable view is deterministic mock foundation data; real provider fixtures and mappings remain future work.
- [ ] Zermelo developer documentation link in the original requirements returns 404 and needs a replacement or verification source.
- [ ] Somtoday official and community API behavior must be checked before implementation.
