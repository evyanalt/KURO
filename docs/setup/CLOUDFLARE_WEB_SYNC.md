# Cloudflare Pages Somtoday web sync setup

## Status and prerequisites

KURO includes a same-origin Cloudflare Pages Functions backend for Somtoday and Zermelo connection flows, token custody, and timetable access. Somtoday web OAuth additionally requires approval of its web client and callback. It is not live-ready until all of these are true:

1. The repository is deployed as a **Cloudflare Pages project**, not a standalone Worker.
2. A D1 database is created and its ID is set in `wrangler.toml`.
3. All D1 migrations are applied.
4. The required Pages runtime variables and provider encryption secrets are configured.
5. Somtoday approves a web OAuth client and the exact HTTPS callback for the chosen Pages hostname.

Do not use the historical `somtoday-leerling-native` client ID for web unless Somtoday confirms it is registered for the KURO callback. Do not invent a client secret or share credentials with KURO maintainers.

## 1. Prepare the repository

Cloudflare builds the code that has been pushed to GitHub; it cannot see uncommitted local changes. Push only the branch and code you want to test. Never commit `.dev.vars`, tokens, OAuth client secrets, or the encryption key.

The provided build was confirmed working with Node.js 24 and npm 10. Run these checks locally first:

```powershell
npm ci
npm test -- --maxWorkers=2
npm run build
```

The Vite build writes static assets to `dist`. The `functions/` directory contains the separate Pages Functions API routes.

## 2. Create a Pages project (not a Worker)

The deployment log showing `npx wrangler deploy` is using the **Workers** deploy command. This repository is configured for Pages (`pages_build_output_dir` in `wrangler.toml`) and Pages Functions. `wrangler deploy` expects a Worker entry point or Workers Static Assets configuration, which KURO does not currently have.

For the safest test-only setup, create a **Direct Upload Pages project** with Wrangler. This leaves the production URL empty until you explicitly deploy to it:

```powershell
npx wrangler login
npx wrangler pages project create
```

Choose a distinct name such as `kuro-web-test` and the repository's normal production branch when prompted. Project creation alone does not upload the site. This is still a public Pages project once a deployment is made.

> **Direct Upload limitation:** Cloudflare does not let a Direct Upload project later switch to Git integration. This is a good test-only option. When you want automatic Git builds, create a second Pages project connected to Git.

To deploy a preview without deploying the production branch, first build and then deploy from the repository root:

```powershell
npm run build
npx wrangler pages deploy dist --project-name kuro-web-test --branch kuro-preview
```

Use your project name in place of `kuro-web-test`. The `kuro-preview` branch name should differ from the production branch. Wrangler reports the preview URL after deployment. Run the command from the repository root so it includes `functions/` alongside `dist`.

**The preview is public unless you configure Cloudflare deployment protection.** It contains the whole built KURO UI; a preview branch prevents it becoming the production deployment, but does not make it private.

If you instead choose **Git integration**, create a **Pages** project (not a Worker), set repository root `/`, build command `npm run build`, and output directory `dist`. Pages handles deployments itself; there is no separate `npx wrangler deploy` command. A push to the configured production branch deploys to the production URL, so use Git integration only when that is acceptable.

## 3. Create and bind a D1 database

The current `wrangler.toml` deliberately contains `REPLACE_WITH_D1_DATABASE_ID`. Wrangler deployments that load this binding will not be ready until you replace it with a real D1 database ID.

1. From the repository root, log into Wrangler and create a database:

   ```sh
   npx wrangler login
   npm run cf:d1:create
   ```

2. Copy the database ID from Wrangler's output into `wrangler.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`. Keep the binding name exactly `KURO_DB`.
3. In the Pages project's **Settings → Functions → D1 database bindings**, bind `KURO_DB` to the database. Configure the Preview environment first; avoid binding a production database while still testing.
4. Apply the schema migration to that database:

   ```sh
   npx wrangler d1 migrations apply KURO_DB --remote
   ```

Use `--remote` only for the Cloudflare D1 database. Wrangler's local D1 database is separate.

## 4. Configure Preview variables and secrets

In **Pages → Settings → Variables and Secrets**, add these to the **Preview** environment:

| Name | Value |
| --- | --- |
| `KURO_PUBLIC_ORIGIN` | Exact HTTPS origin for the preview deployment, with no trailing slash |
| `SOMTODAY_WEB_CLIENT_ID` | Client ID Somtoday approves for this callback |
| `SOMTODAY_WEB_REDIRECT_URI` | Exactly `${KURO_PUBLIC_ORIGIN}/api/somtoday/callback` |
| `SOMTODAY_TOKEN_ENCRYPTION_KEY` | Secret containing base64-encoded 32 cryptographically random bytes |
| `ZERMELO_TOKEN_ENCRYPTION_KEY` | Separate Secret containing base64-encoded 32 cryptographically random bytes |

For a branch preview, the origin is usually `https://<branch>.<project>.pages.dev`. Copy the actual preview URL shown by Cloudflare rather than guessing it. Set `KURO_PUBLIC_ORIGIN` to just the origin (for example `https://kuro-preview.kuro.pages.dev`) and `SOMTODAY_WEB_REDIRECT_URI` to that origin plus `/api/somtoday/callback`.

Generate the encryption key on your own computer with Node.js:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Run the command separately for each provider encryption secret and paste each result directly into Cloudflare as a **Secret**, not a regular variable. Do not put keys in source control, paste them into chat, or commit a `.dev.vars` file. Rotating a provider key makes its existing encrypted sessions unreadable; those users must reconnect.

Initially, leave `SOMTODAY_WEB_CLIENT_ID` and `SOMTODAY_WEB_REDIRECT_URI` unset if Somtoday has not approved the web app. KURO will keep Somtoday web login disabled until the required configuration is present. Zermelo uses its separate encryption secret; it does not use Somtoday's client ID or callback. Its endpoint assumptions are community-derived and require real-portal verification before public release.

## 5. Request Somtoday callback approval

Once Cloudflare has given you the final preview URL, ask Somtoday to approve:

```text
https://<your-preview-origin>/api/somtoday/callback
```

Also ask which client ID KURO should use for this web application. Preview and production hostnames are different callbacks; if you later use a custom domain or production hostname, that exact callback may need separate approval.

Do not attempt real login until Somtoday confirms both the client and callback registration.

## 6. Deploy and verify

For manual preview deployment:

```powershell
npm run build
npx wrangler pages deploy dist --project-name <YOUR_PAGES_PROJECT> --branch kuro-preview
```

Then open the Pages preview URL and check:

1. `https://<preview-origin>/api/somtoday/status` returns JSON.
2. Before OAuth configuration, it should report `connected: false` and `canConnect: false`.
3. After the approved client, callback, D1 binding, migration, and variables are configured, it should report `canConnect: true`.
4. Only then test login with your own account. The callback should return to KURO and show the Somtoday connection.

If Git integration is enabled, pushing a non-production branch triggers a preview deployment; pushing the configured production branch deploys the public production site. Do not push to the production branch while you only intend to test.

## Local development

Cloudflare Pages Functions are not served by Vite's `npm run dev`. Build first, then run:

```sh
npm run build
npm run cf:dev
```

The local Pages runtime uses Wrangler configuration and local D1. Replace the placeholder D1 ID first, then use an ignored `.dev.vars` file for local-only configuration. Never reuse production credentials or production encryption secrets in local development. Live OAuth requires a registered HTTPS callback and is not expected to work on a plain local HTTP URL.

## Security and behavior

- The browser calls same-origin `/api/somtoday/*` or `/api/zermelo/*` routes. Provider tokens stay in the BFF and are AES-GCM encrypted in D1 with separate encryption keys.
- The browser receives a random opaque session cookie with `Secure`, `HttpOnly`, `SameSite=Lax`, and `__Host-` protections. OAuth state is stored hashed; PKCE material is encrypted while the attempt is pending.
- Only normalized schedule models and connection metadata are returned to JavaScript. No provider token is returned to or stored in browser local storage.
- Normalized timetable and homework snapshots may be cached locally for offline viewing. Disconnect clears the corresponding snapshots as well as the server-side credential record.
- Somtoday timetable and homework requests are independent. Zermelo currently exposes timetable only; homework and grades are explicitly unsupported.
- The BFF and OAuth integration have unit checks for callback state/expiry validation and authenticated encryption, but there has been no live Somtoday web callback, deployment, or real-account verification yet.

## Checks

```sh
npm test
npm run build
npx tsc --noEmit -p tsconfig.worker.json
```

## Current limitation

The existing Android native login does not authorize the web backend to reuse Android tokens. Web users must complete the separately approved BFF OAuth flow. Cloudflare setup alone cannot make login work until Somtoday confirms the client and callback registration.
