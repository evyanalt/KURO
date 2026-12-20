package com.evyan.kuro.widget

import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ScheduleDay
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Date
import java.util.Locale

data class WidgetLessonItem(
    val title: String,
    val detail: String,
    val badge: String?,
    val date: LocalDate,
)

data class ScheduleWidgetContent(
    val hasProvider: Boolean,
    val date: LocalDate,
    val dateLabel: String,
    val updatedLabel: String?,
    val nextEmptyMessage: String?,
    val todayEmptyMessage: String?,
    val schoolDayEndEmptyMessage: String?,
    val nextLessons: List<WidgetLessonItem>,
    val todayLessons: List<WidgetLessonItem>,
    val remainingLessonCount: Int,
    val schoolDayEndTime: String?,
    val schoolDayEndSubject: String?,
) {
    companion object {
        private const val NEXT_LESSON_LIMIT = 3
        private const val TODAY_LESSON_LIMIT = 5

        fun create(
            days: List<ScheduleDay>,
            hasProvider: Boolean,
            hasSnapshot: Boolean,
            snapshotCoversToday: Boolean,
            date: LocalDate,
            now: LocalTime,
            fetchedAt: Instant?,
            locale: Locale,
            showRoom: Boolean = true,
        ): ScheduleWidgetContent {
            val dateLabel = DateTimeFormatter.ofPattern("EEEE, d MMM", locale)
                .format(java.time.LocalDate.parse(date.toString()))
            val updatedLabel = fetchedAt?.let {
                val time = DateTimeFormatter.ofPattern("HH:mm", locale)
                    .withZone(ZoneId.systemDefault())
                    .format(Date(it.toEpochMilliseconds()).toInstant())
                localized(locale, "Updated $time", "$time bijgewerkt")
            }
            val todayDay = days.firstOrNull { it.date == date }
            val lessons = todayDay?.lessons.orEmpty().sortedBy(Lesson::startTime)
            val nowMinutes = now.hour * 60 + now.minute
            val upcoming = days
                .asSequence()
                .filter { it.date >= date }
                .flatMap { day ->
                    day.lessons.asSequence()
                        .filter { lesson ->
                            lesson.status != LessonStatus.cancelled
                                && (day.date > date
                                || timeInMinutes(lesson.endTime)?.let { it > nowMinutes } == true)
                        }
                        .map { lesson -> day.date to lesson }
                }
                .sortedWith(compareBy<Pair<LocalDate, Lesson>> { it.first }.thenBy { it.second.startTime })
                .toList()
            val nextLessons = upcoming.take(NEXT_LESSON_LIMIT).map { (lessonDate, lesson) ->
                val nextDateLabel = if (lessonDate == date) {
                    null
                } else {
                    DateTimeFormatter.ofPattern("EEE, d MMM", locale)
                        .format(java.time.LocalDate.parse(lessonDate.toString()))
                }
                lessonItem(lesson, nowMinutes, locale, lessonDate, nextDateLabel, showRoom)
            }
            val todayLessons = lessons.take(TODAY_LESSON_LIMIT).map { lesson ->
                lessonItem(lesson, nowMinutes, locale, date, showRoom = showRoom)
            }
            val lastLesson = lessons
                .asSequence()
                .filter { it.status != LessonStatus.cancelled }
                .mapNotNull { lesson ->
                    timeInMinutes(lesson.endTime)?.let { endTime -> endTime to lesson }
                }
                .maxByOrNull { it.first }
                ?.second
            val noScheduleMessage = if (hasSnapshot) {
                localized(locale, "No timetable cached for today", "Geen rooster voor vandaag opgeslagen")
            } else if (hasProvider) {
                localized(locale, "Open KURO to sync your timetable", "Open KURO om je rooster te synchroniseren")
            } else {
                localized(locale, "Choose a provider in KURO", "Kies een rooster in KURO")
            }
            val todayEmptyMessage = when {
                !hasProvider || !hasSnapshot -> noScheduleMessage
                lessons.isEmpty() && snapshotCoversToday ->
                    localized(locale, "No lessons today", "Geen lessen vandaag")
                todayDay == null ->
                    localized(locale, "No timetable cached for today", "Geen rooster voor vandaag opgeslagen")
                else -> null
            }
            val nextEmptyMessage = when {
                !hasProvider || !hasSnapshot -> noScheduleMessage
                upcoming.isEmpty() && lessons.isEmpty() && snapshotCoversToday ->
                    localized(locale, "No lessons today", "Geen lessen vandaag")
                upcoming.isEmpty() ->
                    localized(locale, "No upcoming lessons in the cached timetable", "Geen komende lessen in het opgeslagen rooster")
                else -> null
            }
            val schoolDayEndEmptyMessage = if (lastLesson == null) {
                todayEmptyMessage ?: localized(
                    locale,
                    "School end time is unavailable",
                    "Eindtijd van de schooldag is niet beschikbaar",
                )
            } else {
                null
            }

            return ScheduleWidgetContent(
                hasProvider = hasProvider,
                date = date,
                dateLabel = dateLabel,
                updatedLabel = updatedLabel,
                nextEmptyMessage = nextEmptyMessage,
                todayEmptyMessage = todayEmptyMessage,
                schoolDayEndEmptyMessage = schoolDayEndEmptyMessage,
                nextLessons = nextLessons,
                todayLessons = todayLessons,
                remainingLessonCount = (lessons.size - TODAY_LESSON_LIMIT).coerceAtLeast(0),
                schoolDayEndTime = lastLesson?.endTime,
                schoolDayEndSubject = lastLesson?.subject?.takeIf(String::isNotBlank)
                    ?: lastLesson?.let { localized(locale, "Last lesson", "Laatste les") },
            )
        }

        private fun lessonItem(
            lesson: Lesson,
            nowMinutes: Int,
            locale: Locale,
            date: LocalDate,
            dateLabel: String? = null,
            showRoom: Boolean = true,
        ): WidgetLessonItem {
            val startMinutes = timeInMinutes(lesson.startTime)
            val endMinutes = timeInMinutes(lesson.endTime)
            val current = startMinutes != null && endMinutes != null
                && startMinutes <= nowMinutes && nowMinutes < endMinutes
            val period = lesson.period?.let { localized(locale, "Period $it", "Les $it") }
            val time = "${lesson.startTime}–${lesson.endTime}"
            val room = if (showRoom) lesson.room?.takeIf(String::isNotBlank) else null
            val detail = listOfNotNull(dateLabel, period, time, room)
                .joinToString(" · ")
            val badge = when {
                lesson.status == LessonStatus.cancelled ->
                    localized(locale, "Cancelled", "Vervallen")
                current -> localized(locale, "Now", "Nu")
                else -> null
            }
            return WidgetLessonItem(
                title = lesson.subject?.takeIf(String::isNotBlank)
                    ?: localized(locale, "Lesson", "Les"),
                detail = detail,
                badge = badge,
                date = date,
            )
        }

        private fun timeInMinutes(value: String): Int? {
            val parts = value.split(':')
            if (parts.size != 2) return null
            val hour = parts[0].toIntOrNull() ?: return null
            val minute = parts[1].toIntOrNull() ?: return null
            if (hour !in 0..23 || minute !in 0..59) return null
            return hour * 60 + minute
        }

        private fun localized(locale: Locale, english: String, dutch: String): String =
            if (locale.language == "nl") dutch else english
    }
}
