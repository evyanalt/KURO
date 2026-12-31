# Schedule provider research

This document records initial findings and remaining uncertainties. It distinguishes references and community documentation from verified implementation facts.

## Somtoday

### References

- Community API documentation: https://github.com/elisaado/somtoday-api-docs
- Authentication guide: https://github.com/elisaado/somtoday-api-docs/blob/master/Authentication.md
- Theme integration: https://github.com/Jona-Zwetsloot/Somtoday-Mod

### Community-documented flow

The community documentation describes:

- School discovery through `https://servers.somtoday.nl/organisaties.json`.
- OAuth authorization at `https://inloggen.somtoday.nl/oauth2/authorize`.
- Token exchange at `https://inloggen.somtoday.nl/oauth2/token`.
- A native client ID of `somtoday-leerling-native`.
- PKCE with S256 and state validation.
- Native callback behavior intended for the installed Somtoday app.

These are community reference facts, not a complete official contract. They need live verification before implementation.

KURO currently confirms the authorization and token endpoints through Somtoday's live OIDC discovery document:

- `https://inloggen.somtoday.nl/.well-known/openid-configuration`
- Authorization: `https://inloggen.somtoday.nl/oauth2/authorize`
- Token: `https://inloggen.somtoday.nl/oauth2/token`
- Issuer: `https://somtoday.nl`
- PKCE: `S256` is advertised

This discovery evidence does not confirm that `somtoday-leerling-native` or the historical native callback URI is registered for a KURO web application. Until a KURO-owned callback is verified, KURO must not expose a working-looking browser login or store provider credentials in browser storage.

### Requirements before implementation

- Confirm current authorization and token parameters.
- Do not invent or substitute a browser client ID.
- Verify whether the web browser can safely complete native-style OAuth.
- Document if a backend or proxy is technically necessary.
- Never place credentials or authorization codes in logs or URLs.
- Use platform secure storage on Android.
- Add refresh-token and reauthentication handling.
- Separate provider authentication from normalized schedule mapping.

## Zermelo

### References

- Klascal timetable reference: https://github.com/klascal/klascal.github.io
- Zermelo developer link named in the project requirements: https://zermelo.atlassian.net/wiki/spaces/DEV/pages/22577247/Example+Retrieving+a+Schedule

The named Zermelo developer page currently returns 404 in direct review, so endpoint and exchange behavior require replacement/authoritative verification.

### Expected linking flow

The project vision describes:

- Enter the school Zermelo portal identifier.
- Open the school portal.
- Navigate to external-application linking settings.
- Enter the generated linking code in KURO.
- Exchange the code at `https://{school}.zportal.nl/api/v3/oauth/token`.
- Use the resulting credential for authenticated API endpoints.

This flow is a requirement summary, not proof of exact current parameters. Implementation must verify authorization-code exchange values, response shape, bearer usage, cancellation behavior, and token lifecycle.

### Requirements before implementation

- Use bearer credentials instead of query-string credentials.
- Never log linking codes or access tokens.
- Store credentials in platform secure storage.
- Implement re-link on revocation or expiry.
- Investigate `appointments` and `liveschedule`.
- Verify appointment version and replacement semantics.
- Do not treat `valid=true` as the only cancellation/replacement signal.

### KURO implementation status

The current TypeScript and Android clients implement a first timetable-only adapter using the community-observed linking-code exchange, `users/~me`, and weekly `liveschedule` shapes. These are compatibility hypotheses, not a confirmed provider contract. The clients normalize appointment timestamps, subjects, teachers, locations, groups, slot names, remarks, explicit `cancelled` flags, and provider IDs/versions. They do not infer replacements or changed lessons.

The browser sends the linking code to KURO's same-origin Pages Function; the function exchanges it and stores the access token encrypted in D1. The browser only receives connection metadata. Android exchanges natively and encrypts the access token using an Android Keystore-backed key. Neither route sends credentials to JavaScript. Token refresh/expiry behavior is not established; an HTTP 401 currently asks the user to reconnect. Homework and grades are explicitly unsupported by this adapter.

Before calling the integration verified, test with a consenting account on a real school portal, preserve only sanitized fixtures, confirm all request/response fields and token lifetime, and update this section if portal variants require different behavior.

## Somtoday grades

The community docs describe `GET /rest/v1/resultaten/huidigVoorLeerling/{leerlingId}` and `Range: items={start}-{end}` pagination, with a maximum page size of 100. KURO resolves one student using `/rest/v1/leerlingen`, requests the documented result-column additional fields, and maps individual numeric rows into the shared grade model. If the documented `Range` request returns HTTP 404, KURO retries using the same `items={start}-{end}` query parameter used by its homework endpoints. On the connected Android test account, both the documented request and the `items=0-99` fallback returned empty 404 responses from `api.somtoday.nl`; the lookup of `/rest/v1/leerlingen` and homework requests work on that account. The grade responses include `Server: cloudflare` but no body, which identifies the API's response infrastructure and does not indicate that KURO's Cloudflare proxy handled the request. KURO uses `geldendResultaat` when present, otherwise `resultaat`; `datumInvoer` is the current date field in the available example. Average rows, excluded results, unmade tests, non-numeric values, and records without a stable ID or subject are omitted. An authoritative current Somtoday API contract is needed to resolve whether this path is available to this account/API host.

The reference example does not establish a reliable weighting or maximum-score field. KURO currently treats numeric results as values out of 10 and uses weight 1 unless a positive `gewicht`/`weging` is present. These mappings are compatibility assumptions, not an official Somtoday contract, and need sanitized real-response verification. Somtoday grade rows are read-only; the current local manual records remain independent and may be double-counted if the user enters the same result twice.

## Shared provider contract

Both providers must map their data into a normalized timetable model and expose:

- Connect/disconnect.
- Authentication status.
- Schedule range fetch.
- Optional additional lesson information.
- Cache refresh.
- Provider source and provider-specific metadata.
