# KURO project setup

## Current web application

The web application requires Node.js and npm. The repository has been inspected on Windows, but Node/npm was not available on the current PATH during Phase 0.

From the repository root:

```sh
npm install
npm run dev
```

Production build:

```sh
npm run build
```

Run focused tests:

```sh
npm test
```

Preview a build:

```sh
npm run preview
```

The Vite entry point is `index.html`; React starts in `src/main.tsx`.

## Verified repository baseline

- React 18.
- TypeScript 5.
- Vite 6.
- React Router 7.
- TanStack Query 5.
- Lucide React.

The package scripts only cover development, build, and preview. No test or lint script currently exists.

## Future native applications

Android and Wear OS are not present yet. They should use separate native projects and tooling:

- Android: Android Studio, JDK, Kotlin, Jetpack Compose, Android SDK.
- Wear OS: Android Studio, Wear OS SDK, target-device tooling.

Do not add these projects until their web/provider contracts are stable.

## Environment and secrets

Never commit:

- Somtoday or Zermelo access tokens.
- Refresh tokens.
- Linking codes.
- OAuth client secrets.
- Personal schedule payloads.
- Private theme account identifiers.

The browser and native platforms require separate credential-handling decisions. See `docs/integrations/PROVIDER_RESEARCH.md` once it is expanded.

## Existing assets

Keep the KURO logo under `public/assets/kuro-logo.svg` and `media/brand/logo.svg` unchanged unless the brand is deliberately updated. Preserve existing Nord and Vesper theme assets under `themes/somtoday/`.
