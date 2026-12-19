package com.evyan.kuro.widget

import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ProviderId
import com.evyan.kuro.core.ScheduleDay
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.util.Locale

class ScheduleWidgetContentTest {
    private val date = LocalDate.parse("2026-12-19")
    private val now = LocalTime.parse("09:30")

    @Test
    fun nextLessonsIncludesCurrentAndUpcomingButSkipsCancelledAndFinishedLessons() {
        val content = ScheduleWidgetContent.create(
            day = ScheduleDay(
                date = date,
                lessons = listOf(
                    lesson("finished", "08:00", "08:45"),
                    lesson("current", "09:00", "09:45"),
                    lesson("cancelled", "10:00", "10:45", LessonStatus.cancelled),
                    lesson("upcoming", "11:00", "11:45"),
                ),
            ),
            hasProvider = true,
            hasSnapshot = true,
            date = date,
            now = now,
            fetchedAt = Instant.parse("2026-12-19T08:00:00Z"),
            locale = Locale.ENGLISH,
        )

        assertEquals(listOf("current", "upcoming"), content.nextLessons.map(WidgetLessonItem::title))
        assertEquals("Now", content.nextLessons.first().badge)
        assertEquals("Cancelled", content.todayLessons[2].badge)
        assertNull(content.nextEmptyMessage)
    }

    @Test
    fun todayWidgetCapsRowsAndReportsTheRemainingCount() {
        val lessons = (1..7).map { index ->
            lesson("lesson-$index", "%02d:00".format(index + 7), "%02d:45".format(index + 7))
        }

        val content = ScheduleWidgetContent.create(
            day = ScheduleDay(date = date, lessons = lessons),
            hasProvider = true,
            hasSnapshot = true,
            date = date,
            now = now,
            fetchedAt = null,
            locale = Locale.ENGLISH,
        )

        assertEquals(5, content.todayLessons.size)
        assertEquals(2, content.remainingLessonCount)
        assertEquals(3, content.nextLessons.size)
    }

    @Test
    fun emptyStatesDistinguishMissingCacheFromAnEmptySchoolDay() {
        val noSnapshot = ScheduleWidgetContent.create(
            day = null,
            hasProvider = false,
            hasSnapshot = false,
            date = date,
            now = now,
            fetchedAt = null,
            locale = Locale.ENGLISH,
        )
        val emptyDay = ScheduleWidgetContent.create(
            day = ScheduleDay(date = date, lessons = emptyList()),
            hasProvider = true,
            hasSnapshot = true,
            date = date,
            now = now,
            fetchedAt = null,
            locale = Locale("nl"),
        )

        assertEquals("Choose a provider in KURO", noSnapshot.todayEmptyMessage)
        assertEquals("Geen lessen vandaag", emptyDay.todayEmptyMessage)
        assertEquals("Geen lessen vandaag", emptyDay.nextEmptyMessage)
    }

    @Test
    fun connectedProviderWithoutCachedSchedulePromptsForSyncInsteadOfReconnect() {
        val content = ScheduleWidgetContent.create(
            day = null,
            hasProvider = true,
            hasSnapshot = false,
            date = date,
            now = now,
            fetchedAt = null,
            locale = Locale.ENGLISH,
        )

        assertEquals("Open KURO to sync your timetable", content.todayEmptyMessage)
    }

    private fun lesson(
        title: String,
        startTime: String,
        endTime: String,
        status: LessonStatus = LessonStatus.scheduled,
    ) = Lesson(
        id = title,
        subject = title,
        startTime = startTime,
        endTime = endTime,
        status = status,
        source = ProviderId.somtoday,
        startAt = Instant.parse("2026-12-19T09:00:00Z"),
        endAt = Instant.parse("2026-12-19T09:45:00Z"),
        timezone = "Europe/Amsterdam",
    )
}
