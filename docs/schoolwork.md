# Homework and grades

The web app currently provides local-first homework tracking and a manual gradebook. Users can add assignments with subjects, due dates, and notes; mark them complete; and delete them. Grade records include a subject, assessment name, score, maximum score, date, and weight. The grade overview calculates a weighted mean normalized to a 10-point scale, both overall and per subject.

These records are stored in browser `localStorage` under `kuro.schoolwork`, in a versioned object containing homework and grade arrays. They are local to the current browser profile and device. They are not fetched from, or synchronized with, Somtoday or Zermelo. Clearing browser storage removes them.

The normalized records in `src/models/schoolwork.ts` include a source and optional provider ID so future provider adapters can map remote records into the same UI. Provider authentication, fetching, conflict handling, and remote completion/grade updates remain future work; the current local tracker should not be presented as synchronized school data.
