# Web application architecture

The Vite entry point is the root `index.html`; React mounts from `src/main.tsx`. `src/App.tsx` maps `/` to `/schedule` and provides the schedule, settings, themes, and login routes. The shared layout owns the responsive navigation.

## Schedule data

`src/models/schedule.ts` is the normalized model for a day and its lessons. It contains display-ready lesson details and a small set of status values, without Somtoday- or Zermelo-specific fields.

`src/providers/types.ts` describes the common asynchronous schedule provider contract. The Somtoday and Zermelo directories extend that contract with provider-specific types, but intentionally contain no authentication or network code yet. The schedule page calls `useSchedule`; TanStack Query fetches from the mock provider in `src/lib/mockScheduleProvider.ts`. Replace that provider at the hook boundary when an integration is ready, keeping API mapping inside the provider.

## Styling

`src/styles/index.css` defines theme tokens as CSS custom properties, with semantic roles for surfaces, text, accent and status colors, plus typography, spacing, and radii. Components use those roles so future themes can replace the token values without coupling schedule UI to one palette.
