# Homework System

## Overview
Homework data is managed through the `fetchHomework` method in `SomtodayApiClient`. It is fetched from three dedicated endpoints that represent different homework item types.

## Endpoints & Parameters
The homework retrieval uses common parameters:
- `begintNaOfOp`: `from` date (required)
- `additional` parameters:
  - `swigemaaktVinkjes` — indicates if homework is completed
  - `lesgroep` — class/group identifier (unused in current code)
  - `leerlingen` — student identifier (optional)
  - `geenDifferentiatieOfGedifferentieerdVoorLeerling` — student identifier (optional)

### Endpoints
1. `studiewijzeritemafspraaktoekenningen` — study-related homework items
2. `studiewijzeritemdagtoekenningen` — daily study items
3. `studiewijzeritemweektoekenningen` — weekly study items

## Parameter Construction
```kotlin
val common = mutableListOf(
    "begintNaOfOp" to from.toString(),
    "additional" to "swigemaaktVinkjes",
    "additional" to "lesgroep",
    "additional" to "leerlingen",
)

studentId?.let { common += "geenDifferentiatieOfGedifferentieerdVoorLeerling" to it }
```

## Homework Parsing
`parseHomework` (companion of `SomtodayApiClient`) handles:
- Date parsing: looks for `inleverDatumTijd`, `datumTijd`, `datum`, `beginDatumTijd`, `eindDatumTijd` in the item or its wrapping `swiToekenning` or `studiewijzerItem`.
- Date conversion: attempts `parseLocalDateTime(dateValue, zone)` first; if fails, parses date from the first 10 characters of the string.
- Subject: `additionalObjects.vak.naam` or `assignment.obj("vak").string("naam")`.
- ID: `item.id()` or `${date}-${studyItem.string("onderwerp").orEmpty()}`.
- Description: `studyItem.string("omschrijving")` or `assignment.obj("omschrijving")`.
- Made status: `item.boolean("gemaakt")` or `assignment.obj("additionalObjects")?.obj("swigemaaktVinkjes")?.array("items")?.any { it.jsonObjectOrNull()?.boolean("gemaakt") == true }`.
- Homework is filtered to exclude items due before `from` or after `through`.

## Homework Filtering & Sorting
The final list is filtered:
- `dueDate` must be `>= from` (no earlier dates)
- `dueDate` must be `<= through` (no later dates than 14 days from `from`)
- Sorted by `dueDate`, then `dueTime` (using `LocalTime.MAX` for null times)

## Homework Warnings
- A list of strings (`homeworkWarnings`) is populated with entries like `"studiewijzeritemafspraaktoekenningen (HTTP 500)"` when a non-401 error occurs during homework fetching.
- This list is exposed via the `homeworkWarning` property and is displayed as a warning message: `"Rooster opgehaald, maar huiswerk is onvolledig: ..."`.

## Homework Object Fields
- `id`: unique homework identifier (e.g., `${date}-${studyItem.string("onderwerp")}`).
- `title`: study item subject.
- `description`: study item description or assignment description.
- `subject`: subject name.
- `dueDate`: `LocalDate` (date only, no time).
- `dueTime`: `LocalTime?` (may be null).
- `isCompleted`: boolean (always false in current code).

## Display
Homework is displayed in the main UI via `HomeworkCard` (Compose component), which shows:
- Title and subject with due date/time.
- Description.
- Optional dueTime formatting.

## Implementation Notes
- The `fetchHomework` method is called only if the timetable is successfully retrieved.
- The `homeworkWarnings` list is reset to empty before the fetch starts.
- The `homeworkWarning` getter formats the list into a human-readable sentence.
- Errors during homework fetching do not affect the timetable retrieval, but the UI will show a warning if the list is non-empty.
- Homework items are included in the `TimetableResponse.days` list only if they have a matching `dueDate`.