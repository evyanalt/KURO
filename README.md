# KURO
## Links
[![Discord](https://img.shields.io/discord/1587808740458111018?logo=discord)](https://discord.gg/2BMdZQ75Nb)

## Info
KURO is a cross-platform school timetable client for Somtoday and Zermelo, with a customizable experience across web, mobile and Wear OS that also offers customization for official Somtoday.

> [!NOTE]  
> This project is in active development, and not stable.

## Web app

The web application is built with React, TypeScript and Vite. It includes Cloudflare Pages Functions for provider access. Live Somtoday web login remains disabled until the deployed HTTPS callback/client is approved and Cloudflare Pages plus D1 are configured. Zermelo timetable support is available, but still needs verification against real portals. The schedule can also run with mock data.

### Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`, run `npm test` for the Vitest suite, or preview with `npm run preview`.

### Project map

- `src/pages/` contains the route pages.
- `src/components/` contains shared layout and schedule UI.
- `src/models/schedule.ts` defines the provider-independent timetable model.
- `src/providers/` defines the shared provider contract and provider-specific extension points.
- `src/providers/repository.ts` provides cache-first timetable and homework repositories.
- `src/providers/cache.ts` stores normalized per-day and homework snapshots in browser local storage.
- `src/providers/somtoday/` contains a platform-neutral Somtoday API, PKCE/auth helpers and response parser.
- `src/providers/capacitor/` contains the Android-only bridge adapter; browser builds continue using the web provider and mock.
- `functions/` contains the same-origin Cloudflare Pages BFF; provider tokens remain server-side and are encrypted in D1.
- `src/lib/mockScheduleProvider.ts` supplies the schedule used by the app until integrations are implemented.
- `src/styles/` holds the CSS-variable-based design system and responsive styles.
- `media/` and `themes/` retain the existing brand and Somtoday theme assets.

See [docs/architecture.md](docs/architecture.md) for the initial schedule and provider boundaries.

See [Cloudflare web sync setup](docs/setup/CLOUDFLARE_WEB_SYNC.md) for deployment prerequisites and the Somtoday callback approval blocker.

## Android app

Android uses the same React UI as the website, bundled locally in the APK through Capacitor. Native Kotlin services remain responsible for Somtoday OAuth, Keystore-backed credentials, API requests, caching, and background refresh:

- `:core` contains Kotlin timetable/homework models and provider contracts.
- `:somtoday` contains the platform-neutral Somtoday API adapter.
- `:app` contains the Capacitor host, a narrow JavaScript bridge, Android transport, secure credential storage, local snapshot cache, and refresh scheduling.

The bridge exposes account status and normalized timetable/homework snapshots, plus refresh, connection, and disconnection actions. Provider tokens and PKCE values never cross into JavaScript. School selection currently requires a tenant UUID. See [Android setup and status](docs/setup/ANDROID_SETUP.md).

For preparing a friend-only signed APK alpha, follow the [Android alpha release guide](docs/setup/ANDROID_ALPHA_RELEASE.md).

Build the bundled web assets and sync them into Android before building:

```powershell
npm install
npm run android:sync
cd android
.\gradlew.bat :app:assembleDebug
.\gradlew.bat :core:test :somtoday:test :app:testDebugUnitTest
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. `npm run android:sync` builds and copies the UI locally; the installed app does not depend on the public website. See [Android setup and status](docs/setup/ANDROID_SETUP.md) for prerequisites and the native/browser authentication boundary.

## Documentation

- [Architecture](docs/architecture.md)
- [Project setup](docs/setup/PROJECT_SETUP.md)
- [Provider research](docs/integrations/PROVIDER_RESEARCH.md)
- [Somtoday setup and authentication status](docs/setup/SOMTODAY_SETUP.md)
- [Cloudflare web synchronization setup](docs/setup/CLOUDFLARE_WEB_SYNC.md)
- [Android setup and status](docs/setup/ANDROID_SETUP.md)
- [Android alpha release guide](docs/setup/ANDROID_ALPHA_RELEASE.md)
- [Schedule Profiles](docs/schedule-profiles.md)
- [Project roadmap](docs/roadmap/ROADMAP.md)
- [TODO](TODO.md)
