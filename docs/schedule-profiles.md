# Schedule Profiles

Schedule Profiles describe the structure of a school day. They are separate from a student's timetable: Somtoday or Zermelo remains authoritative for actual appointment start/end times.

## Profile format

The version 1 JSON Schema is [schedule-profile.schema.json](schemas/schedule-profile.schema.json). Runtime parsing and validation are implemented in `src/lib/scheduleProfiles.ts`; imported profile data is parsed as JSON and is never executed.

Top-level fields:

- `schemaVersion`: currently `1`; unsupported versions are rejected.
- `id`, `name`: stable kebab-case identifier and display name.
- `school`, `description`, `author`: optional metadata.
- `provenance`: origin (`builtin`, `community`, `custom`), verification status, and optional source note.
- `settings`: default lesson duration and optional school-day bounds.
- `weekdays`: partial map of weekday schedules. A missing weekday means KURO has no structural data for that day.
- `extensions`: optional object reserved for compatible future additions.

Each configured weekday must contain at least one period. Periods have a positive number and 24-hour `HH:mm` start/end. Breaks are optional and have a name, times, and optional `short`, `lunch`, or `other` type. Periods may be marked optional and may include a name and description.

Runtime validation requires positive durations, unique period numbers per weekday, known weekday names and break types, and non-overlapping lesson/break intervals. `schoolEnd` must be later than `schoolStart` when both are supplied. Weekday-specific variations are supported. Specific calendar dates and shortened-day overrides are not yet modeled.

The built-in Generic school day is an editable example, not a confirmed school's schedule.

## Community catalogue

Static community profiles are published under `public/community/schedule-profiles/`. `index.json` lists downloadable files; the web app loads and validates the index and each referenced profile. Contributors should follow [the community profile guide](../community/schedule-profiles/README.md).

The Harens Lyceum entry is derived from the repository's user-provided schedule notes and is explicitly `unverified`; it is not represented as school-confirmed. The catalogue also includes fictional seven-period and shortened-Wednesday demos for testing; neither describes a real school.

## Storage and UI

The selected profile ID and custom profiles are persisted in browser local storage under `kuro.scheduleProfiles`. Imported profiles are saved as custom profiles and survive reloads. Custom profiles can be deleted after confirmation; deleting the selected custom profile switches selection to the Generic school day preset. Built-in and community presets cannot be deleted. Export produces a formatted JSON file.

The Settings editor provides a search/select list, day-by-day editor, editable periods and breaks, optional periods, ordering controls, and a live timeline preview. The selected profile informs period labels, exact matching break labels, and discrepancy notices. The schedule's current-day snapshot prefers actual, non-cancelled provider appointments for current and next lessons and the expected end time. When appointments are absent, it labels profile periods and countdowns explicitly as structural estimates. It never creates or rewrites provider appointments or changes their times.

## Platform compatibility and limitations

The schema is platform-independent JSON intended for web, Android, and Wear OS. Currently only the web implementation exists. Android and Wear OS adoption, cross-device profile synchronization, and per-date special schedules remain future work.

`school-confirmed` is a provenance status, not proof by itself. Contributors must provide a trustworthy source and describe it; KURO must not promote unverified data to confirmed status automatically.
