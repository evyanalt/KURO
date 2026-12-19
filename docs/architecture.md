# Web application architecture

The Vite entry point is the root `index.html`; React mounts from `src/main.tsx`. `src/App.tsx` maps `/` to `/schedule` and provides the schedule, settings, themes, and login routes. The shared layout owns the responsive navigation.

## Schedule data

`src/models/schedule.ts` is the normalized model for a day and its lessons. It contains display-ready lesson details and a small set of status values, without Somtoday- or Zermelo-specific fields.

`src/providers/types.ts` describes the common asynchronous schedule provider contract. The Somtoday and Zermelo directories extend that contract with provider-specific types, but intentionally contain no authentication or network code yet. The schedule page calls `useSchedule`; TanStack Query fetches from the mock provider in `src/lib/mockScheduleProvider.ts`. Replace that provider at the hook boundary when an integration is ready, keeping API mapping inside the provider.

## Styling

`src/styles/index.css` defines light and dark Material-style color roles as CSS custom properties, alongside typography, spacing, and expressive radii. Components use semantic roles so future themes or generated colors can replace the palette without coupling schedule UI to one scheme.

`src/lib/translations.ts` contains the Dutch and English UI strings. `PreferencesProvider` defaults to Dutch, persists language and theme choices in local storage, and updates the document locale and title. Provider-returned lesson data remains unchanged.
