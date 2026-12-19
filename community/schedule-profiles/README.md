# Contributing schedule profiles

Schedule profiles describe the school's usual day structure. They are not student timetables and must not overwrite actual lesson times returned by Somtoday or Zermelo.

## Contribute a profile

1. Copy `examples/profile-template.json` and give it a unique kebab-case `id`.
2. Record the timetable information you have permission to share. Use school timetables or explicit user-provided data as a source; do not guess missing times.
3. Use 24-hour `HH:mm` times. Add each weekday that differs; a missing weekday means KURO has no profile for that day.
4. Set `provenance.verification` accurately. Use `unverified` unless the information has actually been checked. Do not mark a profile school-confirmed without a reliable school source.
5. Validate against `docs/schemas/schedule-profile.schema.json` and the application's validator.
6. Put the JSON file in a suitable folder under `public/community/schedule-profiles/`.
7. Add its `id`, `name`, optional `school`, and file `path` to `public/community/schedule-profiles/index.json`.
8. Open a pull request describing the source and date checked. Do not include private student schedule data.

When a school changes its timetable, update the profile, explain the source and date in the pull request, and keep the verification status accurate.

The application re-validates downloaded profiles at runtime. JSON profile data is never executed as code.

The catalogue also contains fictional demo profiles for testing different period counts and weekday-specific schedules. They are explicitly labelled as mock data and must not be submitted as real school information.
