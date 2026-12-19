# KURO

KURO is a cross-platform school timetable client for Somtoday and Zermelo, with a customizable experience across web, mobile and Wear OS that also offers customization for official Somtoday.

> [!NOTE]  
> This project is in active development and does not have any releases yet.


## Web app

The web application is built with React, TypeScript and Vite. Its schedule uses realistic mock data by default. Somtoday API and parsing code exists, but browser login remains unavailable until its OAuth callback and secure credential boundary are verified. Zermelo is not implemented.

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
- `src/lib/mockScheduleProvider.ts` supplies the schedule used by the app until integrations are implemented.
- `src/styles/` holds the CSS-variable-based design system and responsive styles.
- `media/` and `themes/` retain the existing brand and Somtoday theme assets.

See [docs/architecture.md](docs/architecture.md) for the initial schedule and provider boundaries.

## Android app

The native Android foundation lives in `android/`:

- `:core` contains Kotlin timetable/homework models and provider contracts.
- `:somtoday` contains the platform-neutral Somtoday API adapter.
- `:app` contains the Compose UI, Android transport, secure credential storage, local snapshot cache, and refresh scheduling.

The native sign-in path is implemented but not yet verified end-to-end with a real Somtoday account. School selection currently requires a tenant UUID. See [Android setup and status](docs/setup/ANDROID_SETUP.md) before attempting a connection.

From the repository root on Windows:

```powershell
cd android
.\gradlew.bat :app:assembleDebug
.\gradlew.bat :core:test :somtoday:test :app:testDebugUnitTest
```

See [Android setup and status](docs/setup/ANDROID_SETUP.md) for prerequisites and authentication limitations.

## Documentation

- [Architecture](docs/architecture.md)
- [Project setup](docs/setup/PROJECT_SETUP.md)
- [Provider research](docs/integrations/PROVIDER_RESEARCH.md)
- [Somtoday setup and authentication status](docs/setup/SOMTODAY_SETUP.md)
- [Android setup and status](docs/setup/ANDROID_SETUP.md)
- [Schedule Profiles](docs/schedule-profiles.md)
- [Project roadmap](docs/roadmap/ROADMAP.md)
- [TODO](TODO.md)
