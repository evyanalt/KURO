# Homework and grades

The web app provides local-first homework tracking and a manual gradebook. Users can add assignments with subjects, due dates, and notes; mark them complete; and delete them. Grade records include a subject, assessment name, score, maximum score, date, and weight. The grade overview calculates a weighted mean normalized to a 10-point scale, both overall and per subject.

Local records are stored in browser `localStorage` under `kuro.schoolwork`, in a versioned object containing homework and grade arrays. They are local to the current browser profile and device. Clearing browser storage removes them. When Somtoday is connected, its read-only homework is fetched separately and shown in the homework view and on matching schedule days; it is not written into the local homework list.

The grades view also fetches read-only individual numeric Somtoday results on web and Android. Provider grades are labeled and cannot be deleted from KURO. Their values are normalized to a maximum of 10 and currently use a default weight of 1 because the community API documentation does not establish a reliable per-grade weighting field. Somtoday's returned average rows, excluded results, unmade tests, and non-numeric marks are omitted so provider averages are not counted twice. The displayed overall and subject averages include both the local manual and fetched Somtoday rows; adding the same Somtoday result manually can therefore count it twice.

Subject icon aliases are configured in `src/data/subject-icons.json`. Each entry lists one or more case-insensitive subject names and a Lucide icon name; unmapped subjects use the generic book icon.
