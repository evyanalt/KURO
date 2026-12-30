# Homework and grades

The web app provides local-first homework tracking and a manual gradebook. Users can add assignments with subjects, due dates, and notes; mark them complete; and delete them. Grade records include a subject, assessment name, score, maximum score, date, and weight. The grade overview calculates a weighted mean normalized to a 10-point scale, both overall and per subject.

Local records are stored in browser `localStorage` under `kuro.schoolwork`, in a versioned object containing homework and grade arrays. They are local to the current browser profile and device. Clearing browser storage removes them. When Somtoday is connected, its read-only homework is fetched separately and shown in the homework view and on matching schedule days; it is not merged into or synchronized with local records.

Subject icon aliases are configured in `src/data/subject-icons.json`. Each entry lists one or more case-insensitive subject names and a Lucide icon name; unmapped subjects use the generic book icon.
