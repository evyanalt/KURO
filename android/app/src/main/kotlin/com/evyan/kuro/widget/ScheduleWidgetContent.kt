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
)

data class ScheduleWidgetContent(
    val dateLabel: String,
    val updatedLabel: String?,
    val nextEmptyMessage: String?,
    val todayEmptyMessage: String?,
    val nextLessons: List<WidgetLessonItem>,
    val todayLessons: List<WidgetLessonItem>,
    val remainingLessonCount: Int,
) {
    companion object {
        private const val NEXT_LESSON_LIMIT = 3
        private const val TODAY_LESSON_LIMIT = 5

        fun create(
            day: ScheduleDay?,
            hasProvider: Boolean,
            hasSnapshot: Boolean,
            date: LocalDate,
            now: LocalTime,
            fetchedAt: Instant?,
            locale: Locale,
        ): ScheduleWidgetContent {
            val dateLabel = DateTimeFormatter.ofPattern("EEEE, d MMM", locale)
                .format(java.time.LocalDate.parse(date.toString()))
            val updatedLabel = fetchedAt?.let {
                val time = DateTimeFormatter.ofPattern("HH:mm", locale)
                    .withZone(ZoneId.systemDefault())
                    .format(Date(it.toEpochMilliseconds()).toInstant())
                localized(locale, "Updated $time", "$time bijgewerkt")
            }
            val lessons = day?.lessons.orEmpty().sortedBy(Lesson::startTime)
            val nowMinutes = now.hour * 60 + now.minute
            val upcoming = lessons.filter { lesson ->
                lesson.status != LessonStatus.cancelled
                    && timeInMinutes(lesson.endTime)?.let { it > nowMinutes } == true
            }
            val nextLessons = upcoming.take(NEXT_LESSON_LIMIT).map { lesson ->
                lessonItem(lesson, nowMinutes, locale)
            }
            val todayLessons = lessons.take(TODAY_LESSON_LIMIT).map { lesson ->
                lessonItem(lesson, nowMinutes, locale)
            }
            val noScheduleMessage = if (hasSnapshot) {
                localized(locale, "No timetable cached for today", "Geen rooster voor vandaag opgeslagen")
            } else if (hasProvider) {
                localized(locale, "Open KURO to sync your timetable", "Open KURO om je rooster te synchroniseren")
            } else {
                localized(locale, "Choose a provider in KURO", "Kies een rooster in KURO")
            }
            val todayEmptyMessage = when {
                day == null -> noScheduleMessage
                lessons.isEmpty() -> localized(locale, "No lessons today", "Geen lessen vandaag")
                else -> null
            }
            val nextEmptyMessage = when {
                day == null -> noScheduleMessage
                upcoming.isEmpty() && lessons.isEmpty() -> localized(locale, "No lessons today", "Geen lessen vandaag")
                upcoming.isEmpty() -> localized(locale, "No more lessons today", "Geen lessen meer vandaag")
                else -> null
            }

            return ScheduleWidgetContent(
                dateLabel = dateLabel,
                updatedLabel = updatedLabel,
                nextEmptyMessage = nextEmptyMessage,
                todayEmptyMessage = todayEmptyMessage,
                nextLessons = nextLessons,
                todayLessons = todayLessons,
                remainingLessonCount = (lessons.size - TODAY_LESSON_LIMIT).coerceAtLeast(0),
            )
        }

        private fun lessonItem(
            lesson: Lesson,
            nowMinutes: Int,
            locale: Locale,
        ): WidgetLessonItem {
            val startMinutes = timeInMinutes(lesson.startTime)
            val endMinutes = timeInMinutes(lesson.endTime)
            val current = startMinutes != null && endMinutes != null
                && startMinutes <= nowMinutes && nowMinutes < endMinutes
            val period = lesson.period?.let { localized(locale, "Period $it", "Les $it") }
            val time = "${lesson.startTime}–${lesson.endTime}"
            val detail = listOfNotNull(period, time, lesson.room?.takeIf(String::isNotBlank))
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
