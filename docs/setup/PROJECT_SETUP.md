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

## Native Android application

The Android project is in `android/` and uses:

- Android Studio, JDK 17 or newer, Kotlin, Jetpack Compose, and Android SDK Platform 35.
- The checked-in Gradle wrapper in `android/`.

See [Android setup and status](ANDROID_SETUP.md) for build commands and the current Somtoday callback limitation. Wear OS is not present yet and should remain a separate native target.

## Environment and secrets

Never commit:

- Somtoday or Zermelo access tokens.
- Refresh tokens.
- Linking codes.
- OAuth client secrets.
- Personal schedule payloads.
- Private theme account identifiers.

The browser and native platforms have separate credential boundaries. The native app uses Android Keystore-backed encryption; browser Somtoday login remains disabled until its callback and secure credential boundary are verified. See [Somtoday setup](SOMTODAY_SETUP.md).

## Existing assets

Keep the KURO logo under `public/assets/kuro-logo.svg` and `media/brand/logo.svg` unchanged unless the brand is deliberately updated. Preserve existing Nord and Vesper theme assets under `themes/somtoday/`.
