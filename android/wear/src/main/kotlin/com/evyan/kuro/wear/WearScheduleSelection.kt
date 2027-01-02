package com.evyan.kuro.wear

import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ScheduleDay
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate

internal fun findUpcomingLessons(
    days: List<ScheduleDay>,
    now: Instant,
    limit: Int,
): List<Pair<ScheduleDay, Lesson>> {
    if (limit <= 0) return emptyList()
    return days.asSequence()
        .flatMap { day -> day.lessons.asSequence().map { day to it } }
        .filter { (_, lesson) ->
            lesson.status != LessonStatus.cancelled && lesson.endAt > now
        }
        .sortedBy { (_, lesson) -> lesson.startAt }
        .take(limit)
        .toList()
}

internal fun findNextLesson(
    days: List<ScheduleDay>,
    now: Instant,
): Pair<ScheduleDay, Lesson>? =
    findUpcomingLessons(days, now, limit = 1).firstOrNull()

internal fun Lesson.subjectLabel(): String =
    subject?.takeIf { it.isNotBlank() }
        ?: subjects?.firstOrNull()?.takeIf { it.isNotBlank() }
        ?: "Les"

internal fun Lesson.locationLabel(): String =
    room?.takeIf { it.isNotBlank() }
        ?: rooms?.firstOrNull { it.isNotBlank() }
        ?: "Lokaal onbekend"

internal fun LocalDate.weekdayLabel(today: LocalDate): String = when {
    this == today -> "VANDAAG"
    else -> dutchWeekdays[dayOfWeek.ordinal].uppercase()
}

internal fun nextLessonTileLines(
    snapshot: TimetableSnapshot?,
    lessons: List<Pair<ScheduleDay, Lesson>>,
    today: LocalDate,
    now: Instant,
): List<TileLine> {
    val next = lessons.firstOrNull()
        ?: return listOf(
            TileLine("VOLGENDE LES", TileTextStyle.label),
            TileLine(
                if (snapshot == null) "Open KURO om te synchroniseren" else "Geen komende lessen",
                TileTextStyle.body,
            ),
        )
    val (day, lesson) = next
    return listOf(
        TileLine(
            if (lesson.startAt <= now) "NU BEZIG" else "VOLGENDE LES",
            TileTextStyle.label,
        ),
        TileLine(lesson.locationLabel(), TileTextStyle.location),
        TileLine(lesson.subjectLabel(), TileTextStyle.title),
        TileLine(
            "${day.date.weekdayLabel(today)} · ${lesson.startTime.take(5).trimEnd(':')}",
            TileTextStyle.body,
        ),
    )
}

internal fun timetableTileLines(
    snapshot: TimetableSnapshot?,
    lessons: List<Pair<ScheduleDay, Lesson>>,
    today: LocalDate,
    now: Instant,
): List<TileLine> {
    if (lessons.isEmpty()) {
        return listOf(
            TileLine("KOMENDE LESSEN", TileTextStyle.label),
            TileLine(
                if (snapshot == null) "Open KURO om te synchroniseren" else "Geen komende lessen",
                TileTextStyle.body,
            ),
        )
    }

    return buildList {
        add(TileLine("KOMENDE LESSEN", TileTextStyle.label))
        lessons.forEach { (day, lesson) ->
            val dayTime = if (day.date == today) {
                lesson.startTime.take(5).trimEnd(':')
            } else {
                "${day.date.weekdayLabel(today)} · ${lesson.startTime.take(5).trimEnd(':')}"
            }
            val nowLabel = if (lesson.startAt <= now) "NU · " else ""
            add(TileLine("$nowLabel$dayTime · ${lesson.subjectLabel()}", TileTextStyle.title))
            add(TileLine(lesson.locationLabel(), TileTextStyle.body))
        }
    }
}

private val dutchWeekdays = listOf(
    "maandag",
    "dinsdag",
    "woensdag",
    "donderdag",
    "vrijdag",
    "zaterdag",
    "zondag",
)
