# Cloudflare Pages Somtoday web sync

## Status and prerequisites

KURO includes a same-origin Cloudflare Pages Functions backend for Somtoday OAuth, token custody, timetable, homework, refresh, and disconnect. It is not live-ready until all of these are true:

1. Somtoday approves a web OAuth client and the exact HTTPS callback for the chosen Pages hostname.
2. The Pages project is deployed on that hostname.
3. A D1 database is created and its ID is set in `wrangler.toml`.
4. The D1 migration is applied.
5. The required runtime variables and encryption secret are configured.

Do not use the historical `somtoday-leerling-native` client ID for web unless Somtoday confirms it is registered for the KURO callback. Do not invent a client secret or share credentials with KURO maintainers.

## Cloudflare project setup

1. Create a Cloudflare Pages project connected to this repository. Use `npm run build` as the build command and `dist` as the output directory.
2. Create a D1 database:

   ```sh
   npm run cf:d1:create
   ```

3. Copy the returned database ID into `wrangler.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`.
4. Apply the migration to the linked database:

   ```sh
   npx wrangler d1 migrations apply KURO_DB --remote
   ```

5. In the Pages project settings, configure:

   | Name | Value |
   | --- | --- |
   | `KURO_PUBLIC_ORIGIN` | Exact public HTTPS origin, e.g. `https://kuro.pages.dev` |
   | `SOMTODAY_WEB_CLIENT_ID` | Client ID approved for KURO's web callback |
   | `SOMTODAY_WEB_REDIRECT_URI` | Exactly `${KURO_PUBLIC_ORIGIN}/api/somtoday/callback` |
   | `SOMTODAY_TOKEN_ENCRYPTION_KEY` | Secret: base64 encoding of 32 cryptographically random bytes |

   Bind the D1 database to the Pages project with the binding name `KURO_DB`. The repository's `wrangler.toml` defines this binding for Wrangler-based environments; verify the binding is also present in the Pages dashboard.

6. Ask Somtoday to register the final callback URI exactly as deployed. Do not enable web connection until Somtoday confirms the client and redirect registration.
7. Deploy, then confirm `/api/somtoday/status` returns valid JSON and `canConnect: true` before testing an authorized account.

Generate a candidate encryption key locally with Node.js:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Set it directly as a Cloudflare secret. Do not put the value in source control, paste it into chat, or commit a `.dev.vars` file. Rotating this key invalidates the ability to decrypt existing sessions; users must reconnect after rotation.

## Local development

Cloudflare Pages Functions are not served by Vite's `npm run dev`. Build first, then run:

```sh
npm run build
npm run cf:dev
```

Set local-only variables in an ignored `.dev.vars` file and use Wrangler's local D1 database. Never reuse production credentials or production encryption secrets in local development.

## Security and behavior

- The browser calls same-origin `/api/somtoday/*` routes. Provider access and refresh tokens stay in the BFF and are AES-GCM encrypted in D1.
- The browser receives a random opaque session cookie with `Secure`, `HttpOnly`, `SameSite=Lax`, and `__Host-` protections. OAuth state is stored hashed; PKCE material is encrypted while the attempt is pending.
- Only normalized schedule/homework models are returned to JavaScript. No provider token is stored in browser local storage.
- Normalized timetable and homework snapshots may be cached locally for offline viewing. Disconnect clears the corresponding snapshots as well as the server-side credential record.
- Timetable and homework requests are independent. Failure of one endpoint must not discard a successful response from the other.
- The BFF and OAuth integration have unit checks for callback state/expiry validation and authenticated encryption, but there has been no live Somtoday web callback, deployment, or real-account verification yet.

## Checks

```sh
npm test
npm run build
npx tsc --noEmit -p tsconfig.worker.json
```

## Current limitation

The existing Android native login does not authorize the web backend to reuse Android tokens. Web users must complete the separately approved BFF OAuth flow. Cloudflare setup alone cannot make login work until Somtoday confirms the client and callback registration.
