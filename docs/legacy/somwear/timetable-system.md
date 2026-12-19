# Timetable System

## Data Models (shared module)
All models are in `shared/src/main/java/com/somwear/shared/Timetable.kt`.

### Lesson
```kotlin
@Serializable data class Lesson(
    val id: String,
    val subject: String,
    val teacher: String,
    val classroom: String,
    val startTime: LocalTime,
    val endTime: LocalTime,
    val date: LocalDate,
    val description: String? = null,
    val isCancelled: Boolean = false
)
```

### Homework
```kotlin
@Serializable data class Homework(
    val id: String,
    val title: String,
    val description: String,
    val subject: String,
    val dueDate: LocalDate,
    val dueTime: LocalTime? = null,
    val isCompleted: Boolean = false
)
```

### TimetableDay / TimetableResponse
`TimetableDay(date, lessons, homework)`, `TimetableResponse(schemaVersion, revision, generatedAtEpochMillis, source, days)`.

### Custom JSON serializers
`LocalDate` and `LocalTime` are serialized as ISO strings via custom `KSerializer`s (`LocalDateSerializer`, `LocalTimeSerializer`). `TimetableJson` uses `Json { ignoreUnknownKeys = true; encodeDefaults = true }`.

### TimetableJson
`encode(response)` / `decode(value)` with tolerant parsing (`ignoreUnknownKeys = true`).

## Planner Utilities (object TimetablePlanner)
- `today(response, clock)`: today's day.
- `tomorrow(response, clock)`: tomorrow's day.
- `day(response, date)`: day by date, defaulting to an empty day.
- `currentLesson(response, now)`: active (not cancelled, start <= now < end).
- `nextLesson(response, now)`: first lesson (not cancelled) starting after `now` (chronologically by date+start).
- `untilNextLesson`, `remainingInCurrentLesson`: durations.
- `upcomingHomework(response, from = today)`: incomplete homework with `dueDate >= from`, sorted by dueDate then dueTime (null sorts after non-null via `LocalTime.MAX`).

## Mock Data
`MockTimetableRepository`:
- `create()` builds a week of mock data: weekdays (Mon–Fri) have lessons, weekends are empty, one biology lesson is cancelled.
- Homework: per-day two items (one due tomorrow unless offset==0, one with dueTime `20:00`), incomplete (never `isCompleted=true`).
- `getTimetable()` and `refresh()` both return `create()` data.
- Supports a clock injection for reproducible "today".

## API Client (`SomtodayApiClient`)
Endpoint set (documented REST v1):
- `/rest/v1/afspraken` — lessons (with query params `sort=asc-id`, `additional=vak`, `additional=docentAfkortingen`, `additional=leerlingen`, `begindatum`, `einddatum`)
- `/rest/v1/leerlingen` — student id resolution
- Homework endpoints: `studiewijzeritemafspraaktoekenningen`, `studiewijzeritemdagtoekenningen`, `studiewijzeritemweektoekenningen`

### fetchTimetable
- Window: from `LocalDate.now()` through +14 days, max 31 days (guard throws if the period exceeds 31 days).
- Fetches the student id first; if none/multiple → throws `SomtodayApiException` with a Dutch message.
- Lessons are parsed per item; schedule is grouped by date; days without lessons still exist (empty `TimetableDay` entries for each date in range).
- Homework is fetched from three endpoints with common params; a failing homework variant (non-401) is recorded in `homeworkWarnings` (list of strings like `endpoint (HTTP 500)`) and does not discard other variants.
- `homeworkWarnings` is exposed via `homeworkWarning` getter → "Rooster opgehaald, maar huiswerk is onvolledig: ...".

### Pagination
- `paged(path, params)` requests ranges via `items=$start-$end`, reads `Content-Range: items start-end/total` (regex `items\s+(\d+)-(\d+)/(\d+|\*)`).
- Stops on short page, missing content-range, malformed range, or when `end+1 >= total`; throws if more than 20 pages.
- A 401 triggers one token refresh attempt; another 401 calls `authenticationRejected()`.

### parseLesson (companion)
Input JSON is loosely inspected via helper extension functions (`JsonObject.obj`, `.string`, `.array`, `.boolean`, `.id()`). Mapping:
- `beginDatumTijd` / `eindDatumTijd` → date+time via `parseLocalDateTime` (OffsetDateTime or LocalDateTime, converted to the configured zone).
- Subject: `additionalObjects.vak.naam`, fallback `vak.naam`, default "Les".
- Teacher: `additionalObjects.docentAfkortingen` or `docentAfkortingen`, default "Onbekende docent".
- Status: `afspraakStatus`; blank or `ACTIEF` (case-insensitive) means not cancelled.
- ID: `links.items[0].id`, or `links[0].id`, or fallback `{start.first}-{start.second}-{subject}`.
- Location: `locatie`, default "Lokaal onbekend".
- Description: `omschrijving` or `titel`.

### parseHomework (companion)
- `swiToekenning` may wrap the item.
- Date: looks for `inleverDatumTijd`, `datumTijd`, `datum`, `beginDatumTijd`, `eindDatumTijd` in item or assignment or studyItem; parses as date-time or date (first 10 chars).
- Made: `gemaakt`, or `additionalObjects.swigemaaktVinkjes.items[].gemaakt`.
- Subject/id fallbacks similar to lessons.

## Timetable Repositories
- `TimetableRepository` interface: `suspend fun getTimetable(): TimetableResponse` and `refresh()`.
- `SomtodayTimetableRepository(api)` delegates to `api.fetchTimetable()`; `getTimetable()` acts as `refresh()`.
- `lastWarning` reflects API homework warnings.

## Data Cache (PhoneTimetableRepository)
- Storage key depends on mode: `response_demo` / `response_connected`, `syncedAt_demo` / `syncedAt_connected` in `timetable-cache` SharedPreferences.
- Demo mode (`data_mode=dmoe`) uses `MockTimetableRepository`; connected mode uses `SomtodayTimetableRepository(SomtodayApiClient(SomtodayAuthClient.get(appContext)))`.
- `getTimetable()` reads from cache; on miss → refresh (network). `refresh()` fetches, saves to cache, then triggers a Glance widget update via `SomWearGlanceWidget().updateAll(appContext)`.
- `lastSyncWarning` is forwarded from the source repository.
- `cached()` and `lastSyncedAt()` expose cache without network.
- `setDemoMode(context, demo)` flips the `data_mode` preference.

## Publishing to Wear OS
`TimetableSync.publish(response)`:
- Only sends when the revision differs from the cached `lastRevision` in `timetable-sync` prefs.
- Builds a `PutDataMapRequest` to data path `/timetable` with:
  - `response` = JSON of the full `TimetableResponse`
  - `revision` = revision string
  - `updatedAt` = epoch millis
- Uses `Wearable.getDataClient(context)`; success stores `lastRevision`.

## Wear OS receives data via SharedPreferences (snapshot approach)
`wear/src/main/java/com/evyan/somwearos/presentation/MainActivity.kt`:
- Reads a snapshot from the `timetable` prefs (`response` key) via `loadSnapshot`.
- Listens for SharedPreferences changes on key `response` to update state.
- If no data, falls back to mock data.
- A "refresh" button sends a wearable message `/refresh` to connected nodes via `Wearable.getMessageClient(context)`.
- Data staleness is computed from `receivedAt` (24h threshold).

Note: the phone-side publish path uses wearable data items (`/timetable` PutData), while the wear app reads from SharedPreferences — the two paths are not synchronized with each other. See "Known Issues" for details.