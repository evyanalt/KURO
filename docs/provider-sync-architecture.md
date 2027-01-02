# KURO provider, cache, and synchronization architecture

Status: mostly proposed architecture; its original snapshot-only Wear design predates the standalone Wear OS requirement and initial implementation. The current Wear decision is documented in [Wear OS setup](setup/WEAR_OS.md): phone-owned sign-in provisions a refresh credential to the paired watch, which stores it with Android Keystore and fetches Somtoday directly when it has its own internet connection. Any statements below that prohibit watch credentials describe the earlier proposal and are superseded for the current Wear timetable path. This does not change browser or Android authentication.

## A. Critical review status

This section distinguishes blueprint decisions from unresolved provider-dependent questions. It was added after a critical review of the proposal, existing provider research, and current KURO interfaces.

### Confirmed architectural decisions

The following decisions are suitable for implementation planning:

- Provider adapters, credentials, normalization, cache, and presentation remain separate.
- The initial product supports one active provider/account at a time; timetable merging is out of scope.
- Provider sync is read-only for timetable, homework, and grades in the first release.
- The web UI, Android app, and Wear OS app consume normalized snapshots through platform-specific cache/repository boundaries.
- A watch caches normalized snapshots and receives a refresh credential from the phone only through the paired Wear Data Layer; it never receives raw provider responses.
- Cloud synchronization is not required for the first provider release and is not an implementation dependency.
- `ScheduleProfile` data is advisory only and never rewrites or creates provider appointments.
- A cache hit remains usable after network failure and must be displayed with explicit source/freshness state.
- Cache records are scoped by provider, account, and model/cache schema version; range records index provider data and do not replace per-day authority.
- Provider revisions and versions are provider metadata; canonical UI revision is a KURO-derived normalized fingerprint.
- Unknown provider fields must not become required normalized fields. Storage of diagnostic provider fields is bounded and optional.

These decisions do not establish provider API contracts. Somtoday and Zermelo behavior remains unverified until implementation fixtures are produced from real or authoritative API evidence.

### Unresolved implementation questions

The following items require validation before provider code is accepted:

- **Somtoday**: current OAuth client parameters, browser callback feasibility, school discovery, API pagination fields, cancellation/change semantics, homework endpoints, refresh-token rotation, and rate-limit behavior.
- **Zermelo**: authoritative linking-code exchange parameters, portal host rules, bearer usage, endpoint variants, `appointments` versus `liveschedule`, and cancellation/replacement/version semantics.
- **Web security**: whether a backend-for-frontend is required for each provider and what account, PKCE, and callback state it owns.
- **Cloud**: whether provider credentials will be cloud-stored at all, and whether watch direct cloud access is a product requirement.
- **Schedule Profiles**: whether matching by period number, time overlap, or provider data is stable enough for a specific school; calendar-date-specific profiles remain future scope.
- **Cross-device preferences**: profile synchronization is separate from timetable/cloud sync and is not a first-release dependency.

## B. Critical review findings

### B.1. Add provider-result identity and stable normalization rules

**Impact**

Stable IDs are required for cache diffing, revision calculation, notifications, and watch updates. `Appointment.id` and `HomeworkAssignment.id` currently have no deterministic construction or collision rules.

**Resolution**

- Define a namespaced stable ID: `providerId + accountKey + providerAppointmentId`, or a KURO opaque ID derived from provider identity plus provider version.
- Fall back to a bounded canonical tuple only when a provider has no entity ID: provider account, provider type, start, end, subject, and source occurrence.
- Never use display names alone as identity.
- Require providers to expose a content identity and, where available, a version/revision value.
- Use account-independent watch delivery only for data, never for cache keys or provider identity.

### B.2. One provider/account at a time is too implicit

**Impact**

Supporting simultaneous provider identities, account switching, and provider merge behavior would create ambiguous revisions and conflicts.

**Resolution**

- Keep a single `activeAccountId` and a single active provider/account pair in the first release.
- Preserve cached records for other provider/account pairs, but do not merge or display them simultaneously.
- Defer multi-account/provider selection and provider merge rules to a later design.
- `ProviderId` remains in records for future multi-source support, but no UI merge behavior is defined initially.

### B.3. The normalized model must include a complete schoolwork contract

**Impact**

Homework and grades are named in snapshots and provider capabilities but have no portable data model, conflict policy, or identity/version rules.

**Resolution**

Add provider-neutral resource envelopes:

```typescript
interface HomeworkAssignment {
  id: string
  providerId: ProviderId
  accountId: string
  providerAssignmentId?: string
  providerVersion?: string
  title: string
  description?: string
  subject?: AppointmentText
  dueAt?: string
  dueDate?: string
  completed: boolean
  completionSource: 'provider' | 'local'
  updatedAt: string
  sourceChangedAt?: string
  metadata: ProviderMetadata
}

interface GradeRecord {
  id: string
  providerId: ProviderId
  accountId: string
  providerGradeId?: string
  providerVersion?: string
  subject: string
  title: string
  score: number
  maxScore: number
  weight?: number
  date: string
  updatedAt: string
  metadata: ProviderMetadata
}

interface ResourceSnapshot {
  schemaVersion: 1
  snapshotId: string
  providerId: ProviderId
  accountId: string
  section: 'homework' | 'grades'
  fetchedAt: string
  expiresAt?: string
  revision: string
  completeness: 'full' | 'partial'
  warnings: ScheduleWarning[]
  items: Array<HomeworkAssignment | GradeRecord>
}
```

Rules:

- Homework and grade synchronization remains read-only in the first release.
- Existing web local homework completion and grade edits remain separate local records.
- Never merge local completion state into provider records silently.
- `completed=true` may come only from a verified provider write/read response or provider-mapped status.
- Watch delivery must opt in to schoolwork data and apply the same bounded, non-secret snapshot model.

### B.4. Improve status semantics and provider data boundaries

**Impact**

`changed` and `cancelled` do not distinguish provider-originated changes from KURO comparisons. Arbitrary `providerFields` objects may grow, leak provider metadata, or become a de facto provider contract.

**Resolution**

Use provider-neutral status and provenance:

```typescript
type AppointmentStatus =
  | 'scheduled'
  | 'changed'
  | 'cancelled'
  | 'added'
  | 'moved'

interface ProviderMetadata {
  providerId: ProviderId
  providerType?: string
  providerVersion?: string
  sourceChangedAt?: string
}
```

Keep provider-specific fields in a provider adapter's private payload or in a separately versioned diagnostic record. Do not include them in the watch or default normalized snapshot.

### B.5. Define the range/cache contract precisely

**Impact**

The proposed exact `startDate:endDate` key can miss overlapping ranges, duplicate network fetches, and cannot invalidate only affected appointments.

**Resolution**

- Cache immutable day snapshots and range indexes separately.
- Read by provider/account plus date; range queries compose cached days and fetch only missing or stale ranges.
- On network success, update only affected days atomically and remove no valid days outside the returned range.
- Cache a range receipt as an index, not a complete range snapshot replacement.
- Add `minFetchedAt`, `maxExpiresAt`, and per-day freshness to cache records.
- Evict only old or inaccessible provider/account data under explicit size and retention limits.

Example:

```text
kuro:day:<schemaVersion>:<providerId>:<accountId>:<YYYY-MM-DD>
kuro:range:<schemaVersion>:<providerId>:<accountId>:<start>:<end>
kuro:meta:<schemaVersion>:<providerId>:<accountId>
```

On account disconnect or logout, delete provider credentials and all cache records for that account. On provider error, never invalidate successful days.

### B.6. Add an explicit cache freshness and invalidation state machine

**Impact**

The proposal has no stale policy, max cache age, retry state, forced refresh behavior, or invalidation precedence.

**Resolution**

Add a formal state for every provider/account/range:

```typescript
type Freshness = 'fresh' | 'stale' | 'expired' | 'unknown'

interface CacheState {
  freshness: Freshness
  lastAttemptAt?: string
  lastSuccessAt?: string
  staleAt?: string
  expiresAt?: string
  retryAt?: string
  invalidation: 'none' | 'force' | 'account' | 'schema' | 'disconnect'
}
```

Required precedence:

1. Account/provider disconnect or schema migration invalidates.
2. Forced refresh supersedes normal throttling.
3. Network failure retains valid data and sets `stale`.
4. `expiresAt` marks expired data but does not delete it.
5. Account or device clock changes must not make cache timestamps negative; timestamps are validated by schema and not trusted for security decisions.

Provider-specific default TTL, stale TTL, and throttling intervals require a decision table during implementation.

### B.7. Provider pagination, rate limits, and partial failures need a shared result contract

**Impact**

The existing interface returns one snapshot and can hide transient, partial, pagination, and throttling failures.

**Resolution**

```typescript
interface ProviderRequestWarning {
  code:
    | 'PARTIAL_DATA'
    | 'RATE_LIMITED'
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'NETWORK'
    | 'INVALID_RESPONSE'
    | 'PAGINATION_LIMIT'
  section: 'timetable' | 'homework' | 'grades'
  retryAt?: string
  retryAfterSeconds?: number
  providerStatus?: number
}

interface ProviderFetchResult {
  items: unknown
  warnings: ProviderRequestWarning[]
  requestRevision?: string
  nextPageAvailable: boolean
  exhausted: boolean
  rateLimit?: {
    remaining?: number
    resetAt?: string
  }
}
```

Rules:

- Never retry 400, 403, or 404 as network failures.
- Retry 408/425/429 and selected 5xx with provider-aware exponential backoff and jitter.
- Respect `Retry-After` for 429 and provider reset headers when present.
- Bound concurrent provider requests and total page count.
- Treat 401 as a credential refresh/relink state, not as a generic fetch failure.
- Revalidate the provider session once per concurrent refresh; never loop refresh-on-401 indefinitely.
- Cancellation is propagated through every HTTP and pagination call.
- A partial response publishes successful data and explicit warnings; it never silently replaces a full snapshot with partial data.
- Persist only the warning codes and bounded provider-safe message, not response bodies.

Somtoday homework and Zermelo resource failures should preserve timetable success and mark only the affected resource partial.

### B.8. Authentication needs platform-specific implementation decisions

**Impact**

The proposal says credentials remain secure but does not define web browser custody, Android Keystore metadata, Zermelo linking-code lifetime, or reauthorization precedence.

**Resolution**

- Confirm whether each provider has a supported browser/native OAuth contract before implementation.
- For a web Somtoday flow, use a backend/BFF if secrets or callback custody are unavailable in public browser code. Store only a BFF/KURO session in the browser and keep provider credentials server-side or in a provider credential service.
- For Android, use Android Keystore-backed keys and an encrypted credential store. Protect refresh tokens as such; do not treat the token text as an application setting.
- Define one credential record: provider/account, credential type, secret reference, issued/expiry metadata, rotation state, and reauth reason. Never store provider secret text in snapshot, profile, or analytics stores.
- Zermelo linking codes are one-time setup input; verify expiry and exchange-before-store behavior before a linking code is persisted.
- Access tokens may remain memory-only or encrypted in short-lived secure storage.
- Revoke cloud and provider credentials only on explicit provider disconnect or account removal. Token expiry alone must trigger re-link, not local account deletion.
- Logout must atomically revoke in-memory state, remove the credential record, and remove provider account cache records.

Add an explicit provider auth state machine:

```text
disconnected -> connecting -> connected
connected -> expired -> disconnected
expired -> connecting -> connected
any -> unavailable -> retry/relink
```

### B.9. Watch-offline behavior needs more precise product semantics

**Impact**

The proposal does not establish whether watch direct cloud access is possible or when the watch should stop calling data "live."

**Resolution**

The initial Wear implementation follows a standalone provider mode instead of the earlier phone-relay proposal:

- The phone remains responsible for Somtoday login and account settings.
- The paired phone provisions the refresh credential to the watch; the watch encrypts it with Android Keystore.
- Once provisioned, the watch fetches directly from Somtoday using its own network connection.
- Keep the last normalized snapshot on the watch and label cached data until a watch-side refresh succeeds.
- Access-token and refresh-token changes remain platform-local and are exchanged between the paired apps only as needed for refresh-token rotation.
- Concurrent phone/watch refreshes can conflict if Somtoday rotates refresh tokens; physical-device verification is still required.

A future KURO cloud mode is a separate alternative and is not required by the current direct Somtoday implementation.

### B.10. Cloud architecture is too detailed to be first-release blueprint

**Impact**

The optional cloud section can be mistaken for a concrete implementation and introduces high-cost infrastructure/security risk before provider adapters are stable.

**Resolution**

- Mark cloud sync as a separate future RFC, not Phase F of the local provider implementation.
- First release has no cloud provider credential storage.
- Before a cloud RFC is approved, define threat model, abuse cases, credential migration, provider ToS, data residency, retention, deletion, and re-link/revoke semantics.
- The watch cloud mode must authenticate to KURO through a separate watch/device credential, not the phone's KURO access token.
- Cloud snapshot APIs must not expose provider credential status, provider secret references, or raw responses.
- Provider secret operations require audit logging, least privilege, and KMS-encrypted envelope secrets.

### B.11. Schedule Profiles need an explicit matching and time-zone contract

**Impact**

Profile periods can be misrepresented as actual lessons or can label wrong provider appointments during overlap, delayed starts, substitutions, or DST changes.

**Resolution**

- Profile matching is optional UI enhancement only.
- Match provider appointments to profile periods by provider start/end time overlap first, period number only as fallback.
- Never override provider `start`, `end`, status, subject, teacher, room, or cancellation.
- Expose mismatch when provider times differ from profile period times.
- Use the provider snapshot timezone plus device timezone for display; store appointment boundaries with offsets.
- Define DST behavior and fallback periods for missing weekday calendar data.
- Keep date-specific/shortened-day profile schedules out of the schema until provider and calendar override semantics exist.
- Send only profile ID/revision and display preferences to synchronized devices; profile JSON remains portable data, not provider data.

### B.12. Web, Android, and Wear OS cache and error behavior differ

**Impact**

One abstract cache description could be implemented inconsistently across platforms.

**Resolution**

Define platform guarantees rather than implementation mirroring:

| Platform | Cache authority | Required refresh behavior | Credential authority |
|---|---|---|---|
| Web | IndexedDB snapshot store | TanStack Query + explicit background revalidation | KURO BFF session or browser-native secure flow |
| Android | Room/versioned cache | WorkManager + foreground refresh; system-executable constraints | Android Keystore-backed credential store |
| Wear OS | Snapshot-only watch store | Phone request or future watch cloud scope | No provider credentials |

Each platform must implement the same `CacheState`, `SyncStatus`, and snapshot schema, but storage and scheduler APIs remain platform-specific.

### B.13. Data versioning needs a compatibility matrix

**Impact**

The proposal currently uses `schemaVersion` for both model and cache but no compatibility or downgrade rules.

**Resolution**

Use separate versions:

```text
modelSchemaVersion
cacheSchemaVersion
watchEnvelopeVersion
syncProtocolVersion
```

Rules:

- Additive optional fields are backward-compatible within a minor schema generation.
- Required field additions or enum reductions require a major schema bump.
- Older clients reject unsupported major versions or explicitly fall back to the last compatible snapshot.
- Cache migration must be versioned and must either transform, quarantine, or invalidate; no silent provider payload decoding.
- The watch envelope must include a minimum/maximum supported version and reject an incompatible snapshot rather than rendering partial data.
- Revision is derived independently of cache or envelope schema version.
- Schema validators must reject NaN, invalid offsets, duplicate IDs, and impossible end-before-start ranges.

## 1. Scope and evidence

The proposed design is based on:

- All documents in `docs/legacy/somwear/`
- The current KURO web application in `src/`
- The provider research in `docs/integrations/PROVIDER_RESEARCH.md`
- The existing roadmap and provider TODOs

SomWear source code is not present in this repository or a nearby verified checkout. The public `evyanalt/SomWear` repository is currently public but has no source tree (GitHub reports a 0-byte repository), so this document treats the SomWear documentation as historical evidence and explicitly separates confirmed repository facts from documentation-only claims.

### SomWear concepts that are useful

KURO can reuse these concepts:

- **Provider/repository separation**: authentication, API access, normalization, cache, and presentation remain separate.
- **Cache-first display**: show the last valid schedule, then refresh in the background and expose freshness separately.
- **Encrypted long-lived credentials**: keep provider refresh/access credentials away from UI rendering and use platform secure storage.
- **PKCE and callback validation**: retain strict state, issuer, callback, redirect, expiry, and replay checks.
- **Explicit stale status**: expose `fetchedAt`, `expiresAt`, and refresh/error state instead of inferring freshness from success/failure alone.
- **Independent partial capabilities**: a timetable success must survive an optional homework endpoint failure.
- **Revision publishing**: publish only when normalized content or provider metadata actually changes.
- **Periodic and on-demand refresh**: support scheduled WorkManager refreshes plus user-triggered refreshes.
- **Watch delivery of snapshots**: the watch should receive normalized schedule data, not credentials or provider API responses.

### Concepts not to copy directly

- SharedPreferences as the primary normalized data contract.
- Mode-specific cache keys plus mutable demo/connected booleans as the source of truth.
- Provider-specific response models flowing into presentation code.
- A repository that hides whether a result came from cache or network.
- Fixed 24-hour or 6-hour stale thresholds as universal behavior.
- The watch importing provider JSON or reconstructing provider logic.
- A provider success, refresh warning, and credential state collapsed into one boolean.
- The provider adapter deciding which UI platform receives or caches data.

### SomWear code details worth carrying forward

The legacy pagination and response validation are useful as implementation requirements:

- Resolve or validate the student/entity identifier before retrieving data.
- Handle paginated `items=start-end/total` responses with bounded page counts.
- Convert provider date-times into a local timezone-aware normalized representation.
- Surface partial homework failures without discarding timetable success.
- Retry only refreshable 401/expired-session conditions.
- Use one in-flight refresh/credential operation to prevent concurrent token refresh races.

The SomWear `TimetableResponse` schema includes revision, generated time, source, and days. KURO should preserve this general idea but use a versioned envelope rather than provider-specific day/lesson objects.

## 2. Target architecture

```mermaid
flowchart TB
  subgraph Apps["KURO applications"]
    Web["Web app"]
    Phone["Android app"]
    Watch["Wear OS app"]
  end

  subgraph Native["Platform data boundary"]
    Sync["Sync coordinator"]
    Cache["Normalized snapshot cache"]
  end

  subgraph Domain["Provider-independent domain"]
    Snapshot["Schedule snapshot model"]
    Service["Schedule service"]
    Profile["Schedule profile"]
  end

  subgraph Provider["Provider adapters"]
    Auth["Credential adapters"]
    Som["Somtoday adapter"]
    Zer["Zermelo adapter"]
  end

  subgraph Cloud["Optional KURO cloud service"]
    API["KURO API"]
    Scheduler["Cloud refresh workers"]
    Secret["Secret store"]
  end

  Web --> Service
  Phone --> Sync
  Sync --> Cache
  Sync --> Service
  Watch --> Cache
  Service --> Snapshot
  Service --> Som
  Service --> Zer
  Som --> Auth
  Zer --> Auth
  Phone -. optional .-> API
  Web -. optional .-> API
  API --> Secret
  API --> Som
  API --> Zer
  API --> Cache
  API -. read-only snapshots .-> Watch
```

### Module responsibilities

| Module | Responsibility | Must not know |
|---|---|---|
| Provider adapter | Somtoday/Zermelo endpoints, authentication handshake, pagination, response validation, normalized mapping | React state, Wear UI, Android widgets |
| Credential adapter | Authorize, refresh/relink, revoke, and securely store credentials | Lesson layout or timetable UI |
| Provider-independent schedule model | Describe dates, appointments, status, partial sections, provenance, revisions | Provider payload field names |
| Schedule service | Query, range expansion, cache lookup, refresh deduplication, stale calculation | Raw provider HTTP responses |
| Sync coordinator | Platform scheduling, retry policy, foreground/background delivery | Somtoday/Zermelo endpoint internals |
| Platform cache | Persist snapshots, revisions, freshness, and account/provider keys | OAuth or provider refresh tokens |
| Watch delivery | Deliver a signed or authenticated snapshot envelope and receive refresh requests | Provider credentials or refresh APIs |
| Optional cloud service | Store KURO sessions and provider credentials, refresh on behalf of devices, merge/deduplicate, and publish snapshots | React or Wear rendering APIs |

## 3. Provider-independent timetable model

The current `Lesson` and `ScheduleDay` types should evolve from display-only records into a versioned cross-platform snapshot contract.

```typescript
type ProviderId = 'somtoday' | 'zermelo' | 'mock'

interface ScheduleSnapshot {
  modelSchemaVersion: 1
  snapshotId: string
  providerId: ProviderId
  accountId: string
  startDate: string
  endDate: string
  fetchedAt: string
  expiresAt?: string
  revision: string
  timezone: string
  completeness: 'full' | 'partial'
  warnings: ScheduleWarning[]
  days: ScheduleDay[]
}

interface ScheduleDay {
  date: string
  appointments: Appointment[]
  sourceRevision?: string
  partial?: boolean
}

interface Appointment {
  id: string
  providerAppointmentId?: string
  start: string
  end: string
  status: 'scheduled' | 'changed' | 'cancelled' | 'added' | 'moved'
  subject?: AppointmentText
  teachers: string[]
  rooms: string[]
  groups: string[]
  period?: number
  note?: string
  locationDisplay?: string
  metadata: AppointmentMetadata
}

interface AppointmentText {
  primary: string
  aliases?: string[]
}

interface AppointmentMetadata {
  providerId: ProviderId
  providerAccountId: string
  providerVersion?: string
  providerType?: 'lesson' | 'exam' | 'activity' | 'other'
  sourceChangedAt?: string
}

interface ScheduleWarning {
  code: 'PARTIAL_DATA' | 'STALE_DATA' | 'RATE_LIMITED' | 'PROVIDER_CHANGED'
  section: 'timetable' | 'homework' | 'grades' | 'provider'
  message: string
  retryAt?: string
}
```

Schema rules:

1. Use RFC 3339 UTC timestamps for synchronization metadata and ISO 8601 offsets for appointment boundaries.
2. Store provider versions and account/provider IDs separately from display fields.
3. `cancelled` remains a valid appointment for change awareness. Layout code excludes it from active-time calculations.
4. Overlaps are supported as separate appointments; `period` is a profile hint, never proof of time position.
5. Homework and grades remain provider-resource records in separate collections. They reference a provider account and stable provider ID.
6. Provider diagnostic metadata is separate from required normalized fields. UI and watch code must not require provider-specific fields.
7. Unknown provider fields must be ignored or retained in a provider-private diagnostic record; they must not silently become normalized model fields.
8. Revision is derived from canonical normalized content. The fetch timestamp alone must not mark a snapshot changed.

The existing `src/models/schedule.ts` can remain a compatibility display model initially. A later migration should add an envelope and return normalized appointments to a mapper, without changing every UI component in one step.

## 4. Clean provider interface

The UI-facing provider interface should not own credentials or expose provider payloads.

```typescript
interface ScheduleProvider {
  readonly id: ProviderId
  readonly capabilities: ProviderCapabilities

  auth: ProviderAuth
  getConnectionState(): Promise<ConnectionState>
  getScheduleRange(
    accountId: string,
    startDate: string,
    endDate: string,
    options?: ScheduleFetchOptions,
  ): Promise<ScheduleFetchResult>
  getResourceRange?(
    accountId: string,
    section: 'homework' | 'grades',
    startDate: string,
    endDate: string,
  ): Promise<ProviderResourceResult>
}

interface ProviderAuth {
  getState(accountId?: string): Promise<ProviderAuthState>
  startConnect(): Promise<ProviderConnectIntent>
  completeConnect(input: unknown): Promise<ProviderAccount>
  refresh(accountId: string): Promise<ProviderAuthState>
  disconnect(accountId: string): Promise<void>
}

interface ProviderAuthState {
  status: 'connected' | 'disconnected' | 'expired' | 'connecting' | 'unavailable'
  accountId?: string
  reauthRequired: boolean
  retryAt?: string
}

type ProviderConnectIntent =
  | { type: 'oauth'; authorizationUrl: string; expiresAt: string }
  | { type: 'linking_code'; instructions: string; expiresAt?: string }

interface ProviderAccount {
  accountId: string
  displayName?: string
  schoolName?: string
  providerAccountId: string
}

interface ProviderCapabilities {
  timetableRange: boolean
  cancellation: boolean
  replacement: boolean
  versions: boolean
  homework: boolean
  grades: boolean
  liveSchedule: boolean
}

interface ConnectionState {
  status: 'connected' | 'disconnected' | 'expired' | 'unavailable'
  accountId?: string
  reauthRequired: boolean
  retryAt?: string
}

interface ScheduleFetchOptions {
  forceRefresh?: boolean
  acceptCacheHint?: string
  timeoutMs?: number
}

interface ScheduleFetchResult {
  snapshot: ScheduleSnapshot
  source: 'network' | 'cache'
  rawResponseRef?: string
  warnings: ScheduleWarning[]
  cacheState: CacheState
  exhausted: boolean
}

interface ProviderResourceResult {
  snapshot: ResourceSnapshot
  source: 'network' | 'cache'
  rawResponseRef?: string
  warnings: ScheduleWarning[]
  cacheState: CacheState
  exhausted: boolean
}
```

Credential return values must contain opaque account/credential IDs and auth state, not access or refresh tokens. The platform implementation owns credential storage.

### Somtoday adapter

The Somtoday adapter should own:

- Platform-specific OAuth/PKCE orchestration.
- Callback validation and strict issuer/state checks.
- School/student resolution.
- Base-URL allowlisting and HTTPS enforcement.
- Pagination and content-range parsing.
- Somtoday lesson, appointment, cancellation, and homework mapping.
- Provider-specific 401 handling and reauthentication transitions.

It should not own KURO cache keys or UI state. The web implementation is allowed to delegate OAuth to a backend/BFF if browser native OAuth cannot be made safe.

Somtoday compatibility is not considered confirmed until the following are documented with real response fixtures:

- OAuth authorization/token parameters and callback host/port variants.
- Student resolution and school/tenant selection.
- Appointment, cancellation, subject, teacher, room, and date-time field mappings.
- Pagination and `Content-Range` edge cases.
- Homework endpoint coverage and partial-failure behavior.
- Refresh-token rotation and 401/400 reauthentication behavior.
- Rate-limit headers and provider error/status mapping.

#### Current web implementation status

KURO now contains a Cloudflare Pages Functions BFF scaffold and a browser adapter. The BFF keeps Somtoday credentials server-side, encrypts them in D1, validates PKCE state/callbacks, and returns normalized timetable/homework results. Browser timetable and homework snapshots use the existing provider-independent local cache. This is not yet a verified production flow: Somtoday must approve a web client and exact HTTPS callback, and the Pages/D1 deployment must be configured and tested before web login is considered supported. The Android native credential store remains separate; Android tokens are never bridged into browser JavaScript.

### Zermelo adapter

The Zermelo adapter should own:

- School portal identifier validation.
- External-linking-code exchange.
- `appointments`, `liveschedule`, and resource endpoint variants.
- Zermelo appointment status/version/valid semantics.
- Cancellation and replacement checks.
- Portal-specific account/tenant identity.

It must not infer cancellation solely from `valid=true`, and it must verify appointment version semantics before implementing replacement de-duplication.

Zermelo compatibility is not considered confirmed until the following are documented with real or authoritative fixtures:

- School host validation and external-application linking-code exchange.
- Token response, expiry, refresh/relink, and bearer-credential behavior.
- `appointments` and `liveschedule` endpoint variants.
- Cancellation, replacement, move, and appointment-version semantics.
- Pagination/link behavior and rate-limit headers.
- Homework and grade endpoint support, if those resources are in scope for a provider release.

## 5. Normalization, caching, and delivery

```mermaid
sequenceDiagram
  participant UI as KURO UI
  participant S as Schedule service
  participant C as Platform cache
  participant P as Provider adapter
  participant CR as Credential adapter

  UI->>S: Request range
  S->>C: Read provider/account/range snapshot
  C-->>S: Snapshot or miss
  S-->>UI: Cached snapshot and freshness
  S->>CR: Ensure valid provider session
  CR-->>S: Session valid or reauth required
  S->>P: Fetch range
  P-->>S: Validated provider page(s)
  S->>S: Normalize and canonicalize
  S->>C: Upsert snapshot and revision
  C-->>UI: Updated snapshot stream
```

### Cache key and record

The exact-range key shown below is an initial implementation shape, superseded by the day/range index model in the critical review:

```text
kuro:schedule:<schemaVersion>:<providerId>:<accountId>:<startDate>:<endDate>
```

Each record contains:

- The normalized snapshot
- Canonical revision
- Fetch attempt state
- Last successful fetch
- Last provider warning
- Cache generation or migration version
- Optional raw-response reference, kept outside watch/UI delivery

Provider and account IDs are always part of the key. Demo/mock data is a separate synthetic provider source, not a mode flag on the live cache.

### Stale and partial rules

- The UI always receives a result with source and freshness metadata.
- Cache hit: return immediately and optionally schedule background revalidation.
- Network success: replace the range atomically only after validation and normalization complete.
- Network failure: retain prior snapshot and set stale state plus retry metadata.
- Partial provider response: publish the successful sections with explicit warnings and `completeness='partial'`.
- Stale thresholds are per provider/account and resource; no 24-hour global threshold.
- Watch staleness is based on `fetchedAt` and snapshot `expiresAt`, not paired-phone presence alone.

### Canonical revision

Revision is calculated from canonical normalized JSON, including provider provenance and resource state. Appointment display-only fields, fetch time, and transport metadata must not affect revision. A revision change makes publish/notification work mandatory. A fetch with the same revision updates only the last-seen/freshness metadata unless a warning or availability state changed.

### Cache storage by platform

- Web: IndexedDB preferred for normalized snapshots. `localStorage` remains suitable only for preferences and small UI state.
- Android: Room or a small versioned content store. Provider credentials remain in encrypted secure storage, not in the snapshot database.
- Wear: a dedicated snapshot store containing only deliverable timetable data.
- Raw provider responses: encrypted-at-rest and provider-scoped, or discarded after normalization. Never placed in TanStack Query key data or watch payloads.

## 6. Phone-to-watch synchronization

```mermaid
sequenceDiagram
  participant P as Android phone
  participant C as Android snapshot cache
  participant D as Wear Data Layer
  participant W as Wear app
  participant T as Tile

  P->>C: Normalize and cache schedule
  P->>C: Increment snapshot revision
  C-->>P: Snapshot envelope
  P->>D: Put /kuro/schedule snapshot metadata
  D-->>W: Deliver snapshot envelope
  W->>W: Validate and cache snapshot
  W->>T: Update Tile/timetable UI
  W->>D: Send /kuro/refresh request
  D-->>P: Receive refresh request
  P->>P: Run deduplicated refresh
```

Use one versioned watch contract and one watch cache path:

```typescript
interface WatchScheduleEnvelope {
  schemaVersion: 1
  snapshotId: string
  providerId: ProviderId
  accountIdHash: string
  revision: string
  fetchedAt: string
  expiresAt?: string
  timezone: string
  completeness: 'full' | 'partial'
  warnings: ScheduleWarning[]
  days: ScheduleDay[]
}
```

Rules:

- Never include tokens, callback parameters, refresh state, provider API URLs, or raw provider responses.
- Use a stable account identifier hash or a watch-local account key; do not publish school/student identifiers unnecessarily.
- The watch may cache a snapshot while disconnected.
- The watch refresh request is a capability request and deduplicated command, not a credential forwarding mechanism.
- If no paired phone snapshot exists, show no-account/unavailable rather than silently pretending data is live.
- Limit data size and send range windows rather than all provider history.
- Watch updates should be transactionally applied: validate schema and revision before replacing the watch snapshot.
- Tile and app rendering share the same watch snapshot store.

The SomWear `SharedPreferences + DataClient` split should be replaced with one watch snapshot store used by the app and Tiles.

## 7. Cloud synchronization when the phone is unavailable

Cloud sync is a later, opt-in system. It should not be a required backend for the initial provider implementation.

```mermaid
flowchart LR
  Device["KURO web or native app"]
  KuroAuth["KURO account authentication"]
  API["KURO sync API"]
  Vault["Provider secret vault"]
  Worker["Scheduled refresh worker"]
  DB["Snapshot store"]
  Som["Somtoday"]
  Zer["Zermelo"]

  Device -->|KURO device token| KuroAuth
  KuroAuth --> API
  API --> DB
  API --> Vault
  Worker --> Vault
  Worker --> Som
  Worker --> Zer
  Worker --> DB
  DB -->|snapshot envelope| Device
```

Cloud deployment options:

1. **Device-authoritative, no provider cloud mirror**: the phone remains responsible for refresh. The watch depends on phone connectivity or a separately provisioned watch/KURO snapshot. This is the first implementation.
2. **KURO account mirror**: a cloud backend stores normalized snapshots and short-lived provider sessions. The backend refreshes providers and devices receive schedule snapshots. Provider credentials never reach devices.
3. **Watch as direct KURO client**: the watch authenticates to KURO with its own account/device token and reads snapshot-only APIs or subscriptions. It never receives provider credentials.

Option 2 or 3 should be introduced only after provider adapters and credential security are proven locally. It requires:

- A KURO account and device/session model.
- Provider credential storage in a dedicated secret vault.
- Server-side provider refresh worker with KMS-encrypted secrets.
- A server that validates normalized snapshots before publication.
- Account-scoped snapshot IDs and revision history.
- Device authorization scopes such as `schedule:read`, `schedule:write`, and `sync:subscribe`.
- Revoke/reauth flows for both KURO and provider sessions.
- Explicit opt-in and retention controls.
- Clear disclosure that provider credentials are stored on a KURO cloud service.

If a cloud account is not implemented, no watch fallback should claim that cloud sync exists. It may only retain a local snapshot and show stale status.

## 8. Security boundaries

### Credentials

- Provider refresh tokens and linking codes stay in the credential service.
- Access tokens remain memory-only or short-lived secure-storage records.
- Web secrets must use a backend/BFF if public browser OAuth cannot safely meet provider requirements.
- Android credentials use Keystore/EncryptedSharedPreferences or a platform equivalent.
- The watch has no provider credential storage.
- Provider credentials are never included in snapshot JSON, URL parameters, query keys, logs, analytics, crash reports, or Wear payloads.

### Authentication

- Require PKCE S256 for OAuth where supported.
- Require state validation with constant-time comparison.
- Enforce callback URI allowlists and reject fragments, user info, unknown callback parameters, duplicate parameters, and cross-origin redirects.
- Use an expiry and consume-before-exchange flow for login attempts.
- Redact token responses and provider error bodies before logging.
- Validate the server-provided Somtoday API base URL as HTTPS and restrict to approved hosts.
- Zermelo linking codes and bearer credentials are single-use or short-lived as defined by verified provider behavior.

### Cloud

- KURO cloud access tokens are separate from provider credentials.
- Cloud refresh services can read provider secrets only for a configured account and provider.
- Secrets are envelope-encrypted and not exported to application logs or snapshot stores.
- Watch-facing APIs accept only snapshot delivery scopes.
- Provider account IDs and school identifiers are account-scoped and not exposed as public identifiers.
- Device deauthorization revokes its KURO token but does not silently revoke provider credentials until the user disconnects or the provider session expires.

### Local data

- Cache data is personal and should be removable by logout or account disconnect.
- Logout removes snapshots for the corresponding account/provider and credential secrets.
- The generic app cache must not retain one account's schedule after switching accounts.
- Provider diagnostics and raw payload references require bounded retention and explicit deletion.

## 9. Notifications and write behavior

SomWear's notification flow demonstrates useful states:

- queued
- success
- failure
- stale
- reauthentication required

KURO should normalize these states through `SyncStatus` rather than separate provider notifications:

```typescript
interface SyncStatus {
  status: 'idle' | 'queued' | 'refreshing' | 'success' | 'partial' | 'failed' | 'reauth_required'
  accountId: string
  providerId: ProviderId
  lastAttemptAt?: string
  lastSuccessAt?: string
  nextRetryAt?: string
  warningCodes: string[]
}
```

Provider sync is read-only for timetable/grades by default. Local homework completion and grade edits remain explicitly local or conflict-managed; do not send writes until provider semantics and provider-supported write endpoints are verified.

## 10. Differences from SomWear requirements

| Concern | SomWear | KURO requirement |
|---|---|---|
| Providers | Somtoday only | Somtoday and Zermelo, with provider-independent core |
| Platforms | Android/Wear/shared module | Web, Android, Wear OS |
| Model | `Lesson`, `Homework`, `TimetableResponse` | Versioned snapshot, appointment, resource, provenance |
| Cache | Provider/mode-specific SharedPreferences | Platform cache scoped by provider/account/range |
| Demo/connected | Separate mode preference | Synthetic provider source and explicit connection state |
| Wear | Data item plus SharedPreferences listener | One versioned watch snapshot store and envelope |
| Cloud | None in documented design | Optional future account/cloud snapshot service |
| Overlaps | Not an explicit normalized requirement | Layout must preserve simultaneous and unusual appointments |
| Credentials | Refresh token encrypted on phone | Same for native; web/backend decision; watch no secrets |
| Homework | Somtoday-only partial fetch | Provider capabilities, partial sections, future grade sync |
| Profiles | Not provider-independent in models | Provider-independent period/break profiles |
| Theme/UI | SomWear-specific theme and widgets | Separate KURO app themes and provider theme assets |
| Multi-account | Not a stated requirement | Account/provider keying is required |

## 11. Phased implementation plan

### Phase A: contract and fixtures

- Extend `ScheduleProvider` with explicit auth state and range fetch options.
- Introduce `ScheduleSnapshot` and `Appointment` types beside the existing compatibility model.
- Add provider fixture format for Somtoday and Zermelo responses.
- Add schema validation and canonical revision tests.
- Add overlap, cancellation, replacement, missing fields, partial sections, and pagination fixtures.
- Verify provider APIs and callback behavior against real or authoritative fixtures before live implementation.

Acceptance: provider payloads cannot enter UI code; every normalization case has a fixture.

### Phase B: cache and schedule service

- Implement provider/account/range cache keys.
- Add cache-first TanStack Query behavior or a platform-neutral schedule service.
- Expose stale, partial, warning, and reauth states.
- Preserve cached data after refresh failures.
- Add independent cache keys for mock, Somtoday, Zermelo, and account.

Acceptance: a network failure preserves and clearly labels the last successful schedule.

### Phase C: provider auth and live web/native work

- Implement/verify Somtoday OAuth/PKCE.
- Decide and implement web OAuth/BFF boundary.
- Implement Zermelo linking and verified endpoint mapping.
- Keep provider credentials outside normalized snapshots and UI state.
- Add re-link, revoke, disconnect, and account-switch flows.

Acceptance: credentials are absent from URLs, logs, snapshots, caches, and browser application state.

### Phase D: Android delivery

- Scaffold Android provider and secure credential adapters.
- Add Room/indexed cache and WorkManager refresh.
- Implement notifications and widgets from normalized snapshots.
- Add explicit refresh throttling and retry policy.
- Add Android watch request handling.

Acceptance: Android can refresh, reconnect, and render stale cached data without provider tokens in UI code.

### Phase E: Wear snapshot delivery

- Replace ad-hoc SharedPreferences snapshot handling with one watch snapshot store.
- Publish a versioned watch envelope through Wear Data Layer.
- Implement watch refresh requests and stale status.
- Update app and Tiles from the same snapshot store.
- Add disconnected-watch tests.

Acceptance: Watch app and Tiles show the same revision and never receive credentials.

### Phase F: optional KURO cloud

- Define KURO account/device authentication.
- Add opt-in cloud snapshot storage and provider secret vault.
- Implement server refresh and snapshot publication.
- Investigate and add watch direct-read support only if required.
- Add retention, revoke, deletion, and re-link behavior.
- Add cross-device snapshot and profile synchronization separately from provider credential synchronization.

Acceptance: provider credentials never reach phones, watches, web JavaScript, or user-visible APIs. Cloud snapshots require scoped KURO authentication.

## 12. Migration strategy

1. Keep the existing mock provider and `Lesson` model working during the migration.
2. Add the snapshot/appointment types beside current types and mark the old types as compatibility types.
3. Adapt `useSchedule` and `useScheduleRange` to use the schedule service while preserving existing query keys initially.
4. Add provider/account-aware cache keys and avoid provider merging until provider merge semantics are defined.
5. Port normalization logic into provider adapters first; do not register live providers until fixtures and auth verification pass.
6. Replace the mock source field with source metadata on the snapshot and maintain `source` in the compatibility lesson mapper.
7. For Android, start with one normalized snapshot cache and one watch envelope; do not copy the SomWear repository class hierarchy.
8. Ship web and Android provider integrations one provider at a time.
9. Add cloud sync only after local security and cache behavior are validated.
10. Retain a migration key/version in caches; on mismatch, invalidate safely rather than trying to decode unknown provider data.

No existing working authentication or synchronization code should be changed in this proposal phase.
