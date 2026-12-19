# KURO — Project vision, architecture and implementation roadmap

Welcome to KURO!

This repository is the home of KURO, an open-source, cross-platform school timetable client and customization ecosystem for Somtoday and Zermelo.

Your job is to help build the entire project according to the vision below.

Do not treat this as a generic school timetable application. KURO should be a highly customizable, expressive and polished alternative to the existing school scheduling experience.

---

# Links and references

These repositories and resources are important references. Inspect them before implementing related features.

- **KURO:** https://github.com/evyanalt/KURO
  - This is the actual project you're working on.
- **Somtoday Mod:** https://github.com/Jona-Zwetsloot/ (inspect the relevant repository and identify its exact URL)
  - Reference for Somtoday customization and theme-building functionality.
- **Somtoday API documentation:** https://github.com/elisaado/somtoday-api-docs
  - Reference for authentication and API integration.
- **Klascal:** https://github.com/klascal/klascal.github.io
  - Reference for Zermelo integration and timetable presentation.
- **Zermelo developer documentation:** https://zermelo.atlassian.net/wiki/spaces/DEV/pages/22577247/Example+Retrieving+a+Schedule
  - Reference for the Zermelo API.

You may inspect additional repositories, documentation and implementations where necessary.

Important:

- Treat external repositories as references, not codebases to copy.
- Do not assume older implementations still represent current API behavior.
- Verify API details before implementing them.
- Clearly document anything that cannot be verified.

# Brand and identity

The website and application are called **KURO**.

KURO features monochrome branding with expressive, colorful application content.

Keep in mind:

**Only the logo and core branding are monochrome. The actual application is dynamically themed, expressive and colorful.**

The application is a client for Somtoday and Zermelo that significantly improves their usability and customization.

KURO will eventually feature:

- A complete timetable client.
- Custom themes for Somtoday.
- Android home-screen widgets.
- Wear OS support.
- Notifications for lessons and breaks.
- A theme library and theme builder.
- Extensive customization.
- Additional integrations and features in the future.

KURO will be available on:

- Web.
- Android mobile.
- Wear OS.

The project is independent and is not affiliated with, endorsed by, or officially supported by Somtoday or Zermelo.

# Existing repository

This repository already contains an earlier version of KURO.

I am not particularly happy with that implementation, so treat it primarily as an existing project setup and a source of useful assets or ideas.

You are allowed to substantially replace, rewrite or remove the existing application implementation.

However:

- Inspect the repository before changing anything.
- Preserve the existing KURO logo and its original appearance.
- Preserve relevant licensing information and third-party notices.
- Preserve useful documentation unless it is being deliberately replaced.
- Do not accidentally remove repository configuration or important project metadata.
- Make sure the repository remains buildable after each development phase.

Do not feel obligated to base the new implementation on the old application's code.

# Development philosophy

Build KURO as a proper ecosystem rather than a collection of unrelated applications.

The different platforms should share:

- A consistent design language.
- A normalized timetable data model.
- Provider concepts and API contracts.
- Theme definitions and schemas where practical.
- Common terminology and behavior.

However, do not force platform-specific functionality into a shared implementation when native APIs are more appropriate.

The Android application and Wear OS application should use native platform functionality.

# Technology and architecture

Use the following technologies unless a strong technical reason requires otherwise.

## Web

- React.
- TypeScript.
- Vite.
- React Router.
- TanStack Query for server-state fetching and caching.
- CSS variables for the design system and theming.
- Lucide React for icons.

Use modular components and maintain a clear separation between pages, components, providers, models and utilities.

## Android

- Kotlin.
- Jetpack Compose.
- Material 3.
- Android Glance or another suitable native widget implementation.

## Wear OS

- Kotlin.
- Wear Compose.
- Native Wear OS Tiles.
- A suitable watch-face implementation, after checking target-device compatibility.

Do not force React Native into the project merely to share UI code.

The web, Android and Wear OS applications should be independent frontends consuming compatible data models and provider functionality.

## Suggested repository structure

Use this as a starting point, adapting it when technically necessary.

``` text
KURO/
├── apps/
│   ├── web/
│   ├── android/
│   └── wear/
│
├── packages/
│   ├── core/
│   ├── schedule-model/
│   ├── provider-contracts/
│   ├── theme-schema/
│   └── theme-engine/
│
├── providers/
│   ├── somtoday/
│   └── zermelo/
│
├── mods/
│   └── somtoday/
│
├── themes/
│   └── community/
│
├── docs/
│   ├── architecture/
│   ├── setup/
│   ├── integrations/
│   └── roadmap/
│
├── TODO.md
├── README.md
├── CONTRIBUTING.md
└── LICENSE
```

This is a conceptual monorepo structure. Do not introduce unnecessary tooling or duplicate code just to match it exactly.

For example, Kotlin and TypeScript cannot directly share ordinary source files. Instead, use clearly documented shared schemas and compatible models.

# UI and design

For the UI, I want a highly Material You 3 **Expressive** themed style.

This is one of the most important parts of KURO.

The design should feel like a modern Google application, with the familiarity of Somtoday's timetable layout.

References:

- Google Material 3 Expressive.
- Material 3 Expressive Canvas: https://lnkiai.github.io/m3e-canvas
- The original Somtoday interface.
- The previous SomWear interface and its design direction.

## Design characteristics

- Rounded shapes everywhere.
- Expressive Material 3 shapes.
- Dynamic color theming.
- Tonal surfaces and layered containers.
- Expressive typography.
- Strong visual hierarchy.
- Connected button groups.
- Consistent spacing.
- Appropriate iconography.
- Smooth, expressive animations.

Use Material 3 shape and component conventions.

For connected button groups, adjacent buttons should visually connect, with reduced inner corner radii where appropriate. Refer to the connected components demonstrated in M3 Expressive Canvas.

Use expressive animations with appropriate motion and transitions.

For mobile applications, use animations that feel natural on Android. Do not simply copy web animations onto mobile.

If a mobile application is not currently being implemented, ignore mobile-specific animation requirements until that phase.

## Dynamic theming

The application should support:

- Light theme.
- Dark theme.
- System theme.
- User-selected seed colors.
- Dynamic color generation.
- Consistent color roles across the application.

Use semantic color tokens rather than hardcoding colors into individual components.

Keep the theme engine ready for future image-based color generation and custom theme imports.

Do not make the entire application monochrome just because the logo is monochrome.

Avoid generic dashboard styling, excessive gradients, neon colors and unnecessary glassmorphism.

## Language

The website MUST support Dutch.

English should also be available as an optional second language.

Requirements:

- Dutch (`nl`) is the default.
- English (`en`) is selectable in Settings.
- All interface text must use translation keys.
- Persist the user's language selection.
- Dates and times should respect the selected locale.
- Do not translate actual timetable data such as teacher names, classroom names or subject names.

Keep the translation implementation lightweight and maintainable.

---

# Schedule synchronization

The timetable is the central feature of KURO.

There are two supported providers:

## 1\. Zermelo

Zermelo is generally reliable and does not require users to repeatedly perform the full linking process.

However, it may not expose every detail that teachers enter into Somtoday, particularly when a school uses both systems.

The integration should support:

- Connecting a Zermelo account.
- Retrieving appointments.
- Retrieving updated timetable information.
- Handling cancelled and changed lessons.
- Handling overlapping appointments.
- Computing free periods.
- Retrieving additional schedule information when available.
- Offline timetable caching.

### Zermelo authentication

The expected student-facing linking flow is based on the portal's external application linking functionality.

The user generally needs to:

1. Enter their school's Zermelo portal identifier.
2. Open their school portal.
3. Navigate to Menu → Instellingen → Koppel externe applicatie.
4. Generate or retrieve a personal linking code.
5. Enter that code into KURO.
6. KURO exchanges the code for an access token through the school's Zermelo API.

The commonly referenced token endpoint is:

`https://{school}.zportal.nl/api/v3/oauth/token`

The expected authorization-code exchange uses the `authorization_code` grant.

After successful linking, KURO should use the resulting credential to retrieve timetable information from the appropriate API endpoints.

Important technical requirements:

- Verify the exact exchange parameters against reliable documentation and real responses.
- Do not assume every school has the same configuration.
- Prefer an Authorization Bearer header over putting credentials in query strings.
- Do not log access tokens or linking codes.
- Store credentials securely using platform-appropriate storage.
- On Android, use Android Keystore-backed secure storage.
- Investigate secure browser credential handling separately from native applications.
- Implement a clear re-link flow when credentials expire or are revoked.
- Never send long-lived credentials to Wear OS.

Investigate the `appointments` endpoint and `liveschedule` endpoint where applicable.

Handle appointment versions, cancellation and replacement behavior carefully. Do not assume that `valid=true` or any particular field completely solves version handling without verification.

## 2\. Somtoday

Somtoday requires a separate authentication flow.

It offers more information and features, including homework and lesson details that may not be available through Zermelo.

The Somtoday provider should support:

- Authentication.
- Retrieving the timetable.
- Retrieving homework.
- Lesson details.
- Changed and cancelled lessons.
- Additional information where available.
- Offline caching.

### Somtoday authentication

Use the community Somtoday API documentation as a reference:

https://github.com/elisaado/somtoday-api-docs

The known native authentication flow uses OAuth 2.0 Authorization Code with PKCE.

Known reference values from the community integration documentation include:

- Authorization endpoint: `https://inloggen.somtoday.nl/oauth2/authorize`
- Token endpoint: `https://inloggen.somtoday.nl/oauth2/token`
- Client ID: `somtoday-leerling-native`
- Native callback: `somtoday://nl.topicus.somtoday.leerling/oauth/callback`

Use PKCE with S256, random state, and proper state validation.

Important:

- Verify the current documentation before implementing.
- Do not invent a new OAuth client or redirect URI.
- Do not assume a native redirect can simply be used for a browser-only web application.
- Investigate platform-specific callback handling.
- Keep refresh tokens secure.
- Never expose tokens in URLs, logs or committed configuration.
- Handle authentication failures and token expiration gracefully.

For native Android, use a suitable OAuth library and secure token storage.

For web, investigate a compatible and safe authorization approach before implementation. Do not introduce a backend or proxy without documenting why it is necessary.

## Provider architecture

Both providers MUST work with the same timetable UI.

Create a normalized KURO schedule model.

For example:

``` ts
interface KuroLesson {
  id: string;
  start: string;
  end: string;

  subjects: string[];
  teachers: string[];
  rooms: string[];
  groups: string[];

  status: "normal" | "cancelled" | "changed" | "added";

  note?: string;
  remark?: string;
  content?: string;

  source: "somtoday" | "zermelo";
}
```

This is a starting point, not a requirement to use this exact structure.

Support multiple simultaneous appointments. Do not assume one lesson can occupy an entire time slot.

Provider-specific fields should be retained when useful, without making the common UI dependent on them.

The provider interface should support operations such as:

- Connect.
- Disconnect.
- Check authentication status.
- Fetch a schedule range.
- Fetch additional information where supported.
- Refresh cached information.

Both providers should be independently selectable.

Users should be able to choose either Somtoday or Zermelo from the application settings.

The architecture should also allow for the possibility of using both providers in the future, without assuming that their data can always be safely merged.

---

# Pages and functionality

KURO will have multiple pages.

## 1\. Schedule

The schedule should be very similar to the original Somtoday timetable, with inspiration from Klascal.

This is the most important page.

### Web

On web, show the entire week.

Use a grid with:

- Days horizontally.
- Time vertically.
- Lessons positioned according to their start and end times.

The timetable should resemble the familiar Somtoday weekly timetable.

### Mobile

On mobile, the default view should show one day at a time.

Include:

- All lessons for the selected day.
- Previous and next day navigation.
- A clear current-day indicator.
- A way to switch to a weekly view.

The weekly view should display lessons on a grid covering the entire week.

Adapt the layout for smaller screens rather than simply shrinking the desktop grid.

### Wear OS

Show today's lessons in a simple list.

Each lesson should display:

- Time.
- Subject.
- Teacher.

Keep the interface readable and concise.

### Important timetable behavior

There may be multiple appointments at the same time.

Lessons must therefore be able to stack horizontally when they overlap.

Implement proper layout calculations for overlapping events rather than allowing cards to cover each other.

Also support:

- Cancelled lessons.
- Changed lessons.
- Added lessons.
- Free periods.
- Empty days.
- Missing teacher or classroom information.
- Lessons spanning unusual time ranges.

The schedule should work with mock data before real providers are connected.

## 2\. Themes

This page will contain the KURO theme library.

It will feature pre-made themes for the official Somtoday website/app, using the integration provided by the Somtoday Mod.

Themes will be contributed by me and other people through commits to the GitHub repository.

### Theme library

Themes should be displayed in a list or grid.

When opening a theme, show:

- Title.
- Author.
- Tags (for example: red, blue, nature, dark, minimal).
- Description.
- Light theme download.
- Dark theme download.
- Light CSS copy.
- Dark CSS copy.

### Theme formats

There are two main formats:

**JSON themes**

- Store theme configuration.
- Support accent colors and other configurable values.
- Support automatic favicon configuration.
- Support background images.
- Support other settings provided by the Somtoday Mod.
- Allow users to edit individual theme settings.

**CSS themes**

- Contain styling only.
- Do not contain unrelated configuration or application settings.
- Can be copied directly for use with the Somtoday Mod.

Keep these formats clearly separated.

Create a documented, versioned theme schema.

Validate imported JSON themes before applying them. Do not execute arbitrary JavaScript from theme files.

### Community themes

Use the GitHub repository as the source for community themes.

Design a structure that allows contributors to add themes through pull requests.

Include:

- Theme metadata.
- Author attribution.
- Preview images where available.
- Light and dark theme files.
- Documentation.

Do not blindly trust theme metadata or imported assets.

### Additional theme resources

Include resources such as:

- Matugen templates.
- AI prompts for generating themes.
- Instructions for making custom themes.
- Examples and presets.

### Theme builder

Create a theme builder inspired by the Somtoday Mod's existing theme builder.

Credit the Somtoday Mod appropriately in the interface and documentation.

The builder should allow users to:

- Generate Material 3 color schemes.
- Select colors manually.
- Generate colors from an image.
- Preview light and dark themes.
- Edit individual colors.
- Adjust surfaces and backgrounds.
- Configure background images.
- Export JSON.
- Export CSS.
- Import existing themes.

Replicate as much of the useful customization functionality from the Somtoday Mod as is technically and legally appropriate.

Users should also be able to apply themes they find or create directly within KURO's own interface.

Keep the theme engine reusable across platforms, while recognizing that a Somtoday-specific theme may have different capabilities from a KURO application theme.

## 3\. Widgets (Android only)

The Android application should include a dedicated Widgets section.

Users should be able to:

- View existing KURO widgets.
- Configure widgets.
- Preview their appearance.
- Add widgets to their home screen.
- Export and import widget configurations.
- Share configurations with other users.

### Widget types

Create the following widget types:

1. Next lesson.
2. Current lesson.
3. Next lesson after the current break.
4. Time left at school.
5. End of school day.
6. Today's timetable.
7. Upcoming lessons.
8. Next appointment / upcoming change.
9. Homework overview, when supported by the connected provider.
10. A compact timetable widget.

### Widget customization

Widgets should be highly customizable.

Include options for:

- Background transparency.
- Background image.
- Border radius.
- Border style.
- Margin.
- Padding.
- Dynamic colors.
- Custom colors.
- Typography.
- Icon visibility.
- Information density.
- Date and time formatting.
- Layout variants.
- Refresh interval.

Important Android limitation:

Widget refreshes are controlled by Android and may be throttled. Do not promise arbitrary refresh intervals or implement aggressive background polling.

Use appropriate Android widget update mechanisms and document actual refresh limitations.

Provide a preview in the widget customizer.

Configurations should be portable through a documented versioned format.

## 4\. Wear OS

The Wear OS application should provide a useful timetable experience without requiring the phone to be constantly connected.

### Tiles

Create these Tiles:

1. Next lesson.
2. Time left at school.
3. Today's timetable / upcoming lessons.

Tiles should be concise and readable.

### Watch face

Create a highly customizable watch face.

It should display:

- Current time.
- Next lesson.
- Time left at school.
- Optional date.
- Optional battery information.
- Optional connection or sync status.

### Watch-face customization

Allow customization from the Android companion application.

Options should include:

- Clock font.
- Clock size.
- Clock seconds.
- AOD display style.
- Show/hide next lesson.
- Show/hide time left at school.
- 12-hour or 24-hour format.
- Show/hide battery.
- Show/hide date.
- Background color.
- Accent color.
- Complication placement.
- Layout presets.
- Information density.
- Dynamic colors.
- Custom colors.

Investigate watch-face compatibility carefully.

In particular, check the target Wear OS versions and the Galaxy Watch4's Wear OS 3 compatibility before choosing a watch-face implementation. Do not silently use a framework or format that the target device cannot run.

### Watch synchronization

The watch must retain its last successfully synchronized timetable locally.

Do not assume the Android Data Layer will synchronize with the phone when Bluetooth is unavailable and both devices are only connected to school Wi-Fi.

Investigate the limitations of direct phone/watch communication.

Design a reliable strategy that considers:

- Local caching.
- Synchronization when connected.
- Stale-data indicators.
- Scheduled refreshes.
- Possible future cloud synchronization.

Never send Somtoday or Zermelo long-lived authentication tokens to the watch.

The watch should not depend on the phone being physically present for every timetable lookup.

## 5\. Settings

Create a dedicated Settings page.

Include the following sections.

### Account and schedule provider

Allow users to:

- Connect Somtoday.
- Connect Zermelo.
- Disconnect accounts.
- See the current provider.
- Reconnect expired accounts.
- View connection status.

Make it clear which provider is currently supplying timetable data.

### Notifications

Allow users to configure notifications for:

- A configurable amount of time before the next lesson.
- Before the end of a break.
- When a break ends.
- Upcoming lessons.
- Timetable changes, when detectable.
- Optional daily schedule reminders.

Provide controls for notification timing and enable/disable settings.

Avoid duplicate notifications when the same timetable event is refreshed multiple times.

Respect Android notification permissions and background execution restrictions.

### Appearance

Include:

- Enable/disable dynamic theming.
- Light/dark/system theme selection.
- Seed color selection.
- Language selection.
- Basic appearance settings.

### Information

Include an information page containing:

- KURO repository link.
- Current application version.
- Version information.
- Credits.
- Third-party integrations and acknowledgements.
- A possible personal note from the creator in the future.

---

# Documentation and TODO management

While building KURO, maintain project documentation.

## TODO.md

Create and continuously update a `TODO.md` file.

It should contain:

- Features not yet implemented.
- Features explicitly deferred.
- Known bugs.
- Technical uncertainties.
- Tasks discovered during development.
- Improvements that are outside the current implementation phase.

Organize tasks into categories, for example:

- Web.
- Android.
- Wear OS.
- Schedule providers.
- Themes.
- Documentation.
- Infrastructure.

Use checkboxes.

Do not mark features complete until they are actually implemented and verified.

## Documentation

Create documentation explaining:

### Project setup

- Required development tools.
- How to install dependencies.
- How to run each application.
- How to build each application.
- How to configure development environments.

### Architecture

- Repository structure.
- Shared models.
- Provider architecture.
- Theme system.
- Platform-specific functionality.

### Schedule synchronization

Explain in detail how Somtoday and Zermelo authentication and synchronization work.

Include:

- Authentication flow.
- API endpoints.
- Token handling.
- Data fetching.
- Caching.
- Refresh behavior.
- Error handling.
- Known limitations.

Clearly distinguish verified facts from assumptions.

Documentation should be updated whenever implementation decisions change.

---

# Roadmap

Create a detailed project roadmap in `docs/roadmap/ROADMAP.md`.

The roadmap should cover the entire KURO project, not just the first web application.

Break it into manageable milestones.

Suggested order:

## Phase 0 — Research and foundation

- Inspect existing repository.
- Establish architecture.
- Verify API documentation.
- Define shared models.
- Define provider contracts.
- Establish design system.
- Create TODO and documentation structure.

## Phase 1 — Schedule foundation

- Build the web application shell.
- Implement the timetable UI.
- Add day and week views.
- Implement overlapping lesson layout.
- Add mock schedule data.
- Support Dutch and English.
- Add light and dark themes.

## Phase 2 — Provider integration

- Implement Somtoday authentication.
- Implement Somtoday schedule fetching.
- Implement homework fetching where available.
- Implement Zermelo authentication.
- Implement Zermelo schedule fetching.
- Normalize both providers.
- Add caching and error handling.
- Test both providers against the same UI.

## Phase 3 — Theme ecosystem

- Define the theme schema.
- Build the theme library.
- Integrate the Somtoday Mod theme format.
- Build the theme editor.
- Add JSON and CSS import/export.
- Add community theme support.

## Phase 4 — Android application

- Build the native Android application.
- Integrate schedule providers.
- Add settings and authentication.
- Add notifications.
- Add home-screen widgets.
- Add widget customization and previews.

## Phase 5 — Wear OS

- Build the Wear OS timetable.
- Implement offline caching.
- Implement Tiles.
- Investigate and implement watch-face support.
- Add phone-based customization.
- Test on actual supported devices.

## Phase 6 — Polish and release

- Improve accessibility.
- Improve performance.
- Test different screen sizes.
- Add error handling.
- Add automated tests.
- Finalize documentation.
- Prepare release builds.
- Create contribution guidelines.

This order is a proposal, not a rigid restriction. Adjust it when dependencies or technical findings require it.

For each milestone, include:

- Objectives.
- Dependencies.
- Tasks.
- Acceptance criteria.
- Known risks.
- Estimated complexity (low, medium, high).

Do not invent unrealistic completion dates.

---

# Implementation instructions

This is a large project. Do not attempt to implement everything in one enormous operation.

First inspect the repository and all relevant references.

Then:

1. Create a technical overview of the current repository.
2. Identify existing assets and code worth preserving.
3. Create the proposed architecture.
4. Create the roadmap.
5. Create TODO.md.
6. Create the initial documentation.
7. Identify technical blockers and unverified assumptions.
8. Present the implementation plan.

After that, begin implementing the first milestone.

Work incrementally.

After each milestone:

- Verify that the application builds.
- Run relevant tests.
- Update TODO.md.
- Update documentation.
- Update the roadmap.
- Summarize what changed.
- Identify what should happen next.

Do not silently skip features.

Do not claim something works unless it has actually been implemented and tested.

Do not introduce unnecessary dependencies.

Do not expose secrets or authentication tokens.

Do not copy proprietary code or assets.

Keep the project maintainable, modular and properly documented.

# Final vision

KURO should feel like a complete, polished ecosystem.

It should combine the familiar scheduling experience of Somtoday and Zermelo with the flexibility of a modern Material 3 Expressive application.

The logo stays monochrome.

The application itself is colorful, dynamic, customizable and expressive.

Most importantly, make it feel like KURO — not just another clone of an existing school application.

Let's build it properly. ♡