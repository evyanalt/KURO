# KURO project roadmap

This roadmap covers the web application, provider integrations, theme ecosystem, Android, Wear OS, and release work. Dates are intentionally omitted.

## Phase 0 — Research and foundation

**Objectives**
- Complete repository inspection and establish architecture.
- Verify provider and theme references.
- Define normalized timetable and provider contracts.
- Establish documentation and work tracking.

**Dependencies:** None.

**Tasks**
- [x] Audit the existing web prototype and assets.
- [x] Document provider contracts and platform boundaries.
- [ ] Verify Somtoday and Zermelo authentication facts.
- [ ] Define theme schemas and validation requirements.
- [ ] Establish build and test conventions.
- [x] Establish normalized timetable and homework foundation types.
- [x] Establish provider result/error contracts and mock provider parity.
- [x] Establish cache-first repository behavior and browser cache foundation.

**Acceptance criteria**
- Repository architecture and provider boundaries are documented.
- TODO and roadmap reflect known work and uncertainties.
- Existing branding and theme assets are identified.
- Baseline build instructions are reproducible.

**Known risks**
- Community provider APIs may change or have incomplete documentation.
- Secure browser OAuth is platform-dependent.
- Theme formats may include undocumented legacy fields.

**Complexity:** Medium.

## Phase 1 — Schedule foundation

**Objectives**
- Make the web schedule complete and responsive.
- Replace one-day-only presentation with day and week views.
- Add overlap layout and full schedule states.

**Dependencies:** Phase 0.

**Tasks**
- [x] Add normalized lesson arrays and source metadata.
- [x] Implement overlap-column layout.
- [x] Add desktop week grid.
- [x] Add mobile day view and optional week view.
- [x] Add breathing room between day/week lessons and M3 Expressive connected corners for adjacent lessons.
- [x] Extend connected-corner shape tokens to schedule controls, settings sections, and schedule-profile groups.
- [x] Preserve cached day/week schedules after refresh errors and show refresh/last-updated status.
- [x] Define the versioned Schedule Profile format and runtime validation.
- [x] Add persistent web profile selection, custom editing, preview, and JSON import/export.
- [x] Add the static community profile catalogue and contribution guide.
- [x] Add confirmed deletion for custom profiles and fictional demo profiles with varied weekday schedules.
- [x] Use profiles for period labels, matching break names, and time-conflict hints.
- [x] Add today's provider-first current-lesson/break snapshot and profile-labeled current/next-period fallback.
- [x] Add local-first homework tracking with assignment completion and due dates.
- [x] Add a local gradebook with weighted averages.
- [x] Add account/provider status settings without implying school-account connectivity.
- [x] Add local notification preference controls and clearly indicate that delivery is not active yet.
- [x] Add local-only profile picture selection and removal.
- [ ] Connect homework and grade records to provider synchronization.
- [ ] Add calendar-date-specific special schedules.
- [x] Improve cancelled, changed, added, moved, free-period, and empty states.
- [x] Add deterministic mock schedules and fixtures.
- [ ] Preserve Dutch/English and light/dark behavior.
- [x] Allow the web theme to follow the operating system light/dark preference.
- [x] Add a persistent, user-selectable accent seed color with contrast-aware primary tones.

**Acceptance criteria**
- Desktop and mobile render without overlapping cards.
- Multiple simultaneous appointments remain distinct.
- Week navigation and today navigation work.
- Loading, error, empty, and mock states are tested.
- Web build passes.

**Known risks**
- Hidden provider differences in date/time formats.
- Dense timetable grids on small screens.
- Accessibility and keyboard navigation.

**Complexity:** High.

## Phase 2 — Provider integration

**Objectives**
- Implement secure, verified Somtoday and Zermelo integrations.
- Normalize data and provide cache/error behavior.

**Dependencies:** Phase 1 and provider API verification.

**Tasks**
- [x] Implement a reusable Somtoday API client and normalized response parser.
- [x] Register Somtoday in the provider registry and expose browser account selection.
- [x] Add a Cloudflare Pages Functions BFF scaffold with D1-backed encrypted credentials, PKCE callback validation, session cookies, and normalized data routes.
- [x] Use the provider-independent repository and local cache for browser timetable and homework, including stale/offline fallback.
- [ ] Configure Cloudflare Pages/D1 and verify the approved Somtoday web callback, token exchange, refresh, and disconnect with an authorized account.
- [ ] Complete a verified Somtoday browser/native credential flow.
- [ ] Document and implement Somtoday authentication.
- [x] Implement Somtoday schedule and homework mappings.
- [ ] Document and implement Zermelo linking and schedule fetching.
- [ ] Add cancellation, replacement, overlap, and version handling.
- [ ] Add browser-appropriate credential storage or backend decision.
- [x] Add offline cache and stale-data indicators.
- [ ] Add re-link and disconnect flows.

**Acceptance criteria**
- Both providers expose the same schedule contract.
- A provider can be connected, refreshed, and disconnected.
- Credentials are absent from logs and URLs.
- Cache behavior survives expected refresh failures.
- Mock and live mappings are covered by fixtures/tests.

**Known risks**
- OAuth callback support differs across web and native platforms.
- Zermelo portal configurations vary.
- Provider APIs are not stable official contracts.

**Complexity:** High.

## Phase 3 — Theme ecosystem

**Objectives**
- Add a versioned theme library, builder, and safe imports.

**Dependencies:** Phase 1 design system.

**Tasks**
- [x] Define a versioned KURO theme package schema with metadata, seed color, and fixed Somtoday Mod CSS asset names.
- [x] Validate theme JSON, CSS size, archive contents, and ZIP paths before import.
- [x] Catalog the existing Nord and Vesper themes with detail pages, previews, and author metadata.
- [x] Identify the bundled CSS as Somtoday Mod CSS and preserve existing assets.
- [x] Add copy/download actions for both light and dark Somtoday Mod CSS files.
- [x] Import/export theme packages as ZIP files and persist imported themes locally.
- [x] Use connected M3 Expressive corner radii across theme detail previews and grouped actions.
- [x] Allow applying a theme accent to KURO using its native Material 3 palette.
- [x] Generate a complete Material 3 light/dark color scheme from the selected seed color for the web app.
- [x] Add manual and image-based seed editing.
- [x] Add KURO application-theme JSON import/export and light/dark CSS export.
- [x] Import safe KURO Material 3 CSS variables into the theme builder.
- [x] Persist saved/imported custom KURO themes in a section separate from presets.
- [x] Generate Somtoday Mod light/dark ZIP packages from the active KURO palette.
- [x] Publish Matugen templates, setup instructions, and separate AI prompts for both theme targets.
- [ ] Add standalone Somtoday Mod CSS import.
- [x] Build the first web theme editor with palette editing, image backgrounds, previews, and applying to KURO.
- [ ] Add community theme contribution documentation.

**Acceptance criteria**
- Malformed or unsupported themes fail safely.
- Theme files cannot execute JavaScript.
- JSON and CSS formats are clearly separated.
- Existing theme assets remain usable and attributed.
- Built and community themes share documented metadata.

**Known risks**
- Legacy Somtoday theme fields are poorly documented.
- External image URLs and community assets are untrusted.
- Dynamic-color parity differs across platforms.

**Complexity:** High.

## Phase 4 — Android application

**Objectives**
- Run the existing KURO web UI in Android while retaining native Somtoday authentication, storage, and synchronization; expand to widgets and platform features later.

**Dependencies:** Normalized schema contracts and verified provider authentication.

**Tasks**
- [x] Scaffold Kotlin `:core`, `:somtoday`, and `:app` modules with a Gradle wrapper.
- [x] Add Kotlin normalized timetable/homework models, provider result/error contracts, and ISO snapshot serialization tests.
- [x] Implement the platform-neutral Somtoday API adapter, student resolution, timetable/homework mapping, bounded pagination, and provider-level tests.
- [x] Add Android authorization-code PKCE/state handling and Keystore-backed AES-GCM credential/pending-state storage.
- [x] Add independent app-private timetable/homework snapshots, cached fallback, manual refresh, and six-hour WorkManager refresh.
- [x] Schedule six-hour network-constrained background refreshes with WorkManager.
- [x] Confirm real-account native sign-in and retrieval of timetable and homework during development.
- [x] Bundle the existing React/Vite UI locally in the APK with Capacitor; the app does not depend on the hosted website.
- [x] Replace the duplicate Compose screens with the shared responsive web UI.
- [x] Add a narrow native bridge for status, normalized snapshots, refresh, connect/disconnect, and system-bar appearance without exposing credentials.
- [x] Connect the shared timetable and read-only Somtoday homework views to native snapshots; retain the browser mock path.
- [x] Add Android back handling, external-link routing, safe-area padding, and theme-aware system bars.
- [ ] Repeat real-device OAuth/token-refresh/logout tests and verify callback registration conditions across supported environments.
- [ ] Add verified Somtoday school discovery instead of requiring a manually entered tenant UUID.
- [ ] Add instrumentation/device tests and visual QA for device sizes, callback delivery, offline behavior, and refresh failures.
- [ ] Add settings and notifications.
- [ ] Add a toggle for Android system dynamic wallpaper colors on supported devices, with manual KURO seed-color fallback.
- [ ] Implement lesson and timetable widgets.
- [ ] Add widget customization and portable configuration.
- [ ] Document Android refresh throttling.
- [ ] Add widget previews and sharing.
- **Discontinued:** Native Android live wallpapers. React/WebGL animated backgrounds cannot be reproduced by a native `WallpaperService` with sufficient parity.

**Acceptance criteria**
- The same browser UI runs from locally bundled assets on Android and independently in a normal browser.
- A Somtoday account can connect, fetch timetable and homework, refresh, and view cached data offline.
- Credentials use Keystore-backed storage.
- Notifications respect permissions and deduplicate refreshes.
- Configurable widgets update within Android limits.

**Known risks**
- The native callback/client registration and school discovery are unverified.
- Background refresh restrictions vary by Android version.
- Widget layouts and providers have platform constraints.
- OAuth callback and secure storage setup.

**Complexity:** High.

## Phase 5 — Wear OS

**Objectives**
- Provide a standalone timetable experience on Wear OS while keeping login and account settings on the phone.

**Dependencies:** Android application and synchronization contracts.

**Tasks**
- [x] Scaffold standalone Wear Compose application.
- [x] Fetch Somtoday timetable directly from the watch using the normalized Kotlin provider adapter.
- [x] Provision the refresh credential from the signed-in phone app and encrypt it with Android Keystore on the watch.
- [x] Cache the normalized timetable locally and show an offline copy after refresh failures.
- [ ] Implement next lesson and timetable Tiles.
- [ ] Verify Galaxy Watch4 / Wear OS 3 networking and credential refresh on a physical device.
- [ ] Validate and implement watch-face support if supported.
- [ ] Add background refresh and further companion-phone customization.

**Acceptance criteria**
- Last schedule remains readable offline and stale data is visible.
- After phone login provisions the account, the watch can refresh Somtoday without a connected phone.
- Watch-side refresh credentials are encrypted at rest; token-rotation behavior is verified on supported devices.
- Tiles work on supported target devices.

**Known risks**
- Wear OS target compatibility and watch-face APIs.
- Bluetooth-independent Data Layer limitations.
- Battery and synchronization constraints.

**Complexity:** High.

## Phase 6 — Polish and release

**Objectives**
- Improve quality, accessibility, testing, and release packaging.

**Dependencies:** At least the web milestone and selected platform milestones.

**Tasks**
- [ ] Add automated unit and integration tests.
- [ ] Add accessibility checks.
- [ ] Test responsive and high-density layouts.
- [ ] Improve performance and error recovery.
- [ ] Finalize setup, provider, theme, and contribution documentation.
- [ ] Prepare release builds and license/third-party notices.

**Acceptance criteria**
- Core flows have repeatable tests.
- Supported builds complete in clean environments.
- Known limitations are documented.
- Brand and third-party credits are preserved.

**Known risks**
- Scope growth across three platforms.
- Third-party license and attribution gaps.
- Release infrastructure may need dedicated tooling.

**Complexity:** Medium.
