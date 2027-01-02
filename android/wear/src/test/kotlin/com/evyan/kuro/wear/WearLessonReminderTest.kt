package com.evyan.kuro.wear

import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ProviderId
import com.evyan.kuro.core.ScheduleDay
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class WearLessonReminderTest {
    @Test
    fun choosesTheSoonestFutureNonCancelledLessonAndHonorsLeadTime() {
        val now = Instant.parse("2027-01-02T08:45:00Z")
        val active = lesson("active", "08:00", "09:00")
        val cancelled = lesson("cancelled", "09:15", "10:00").copy(status = LessonStatus.cancelled)
        val soon = lesson("soon", "09:20", "10:00")
        val later = lesson("later", "10:00", "10:45")
        val day = ScheduleDay(
            date = LocalDate.parse("2027-01-02"),
            lessons = listOf(later, active, cancelled, soon),
        )

        val reminder = findNextWearLessonReminder(
            days = listOf(day),
            now = now,
            leadMinutes = 10,
        )

        assertEquals("soon", reminder?.lesson?.id)
        assertEquals(Instant.parse("2027-01-02T09:10:00Z").toEpochMilliseconds(), reminder?.notificationAtEpochMillis)
    }

    @Test
    fun schedulesImmediatelyWhenTheSelectedLeadTimeHasAlreadyPassed() {
        val now = Instant.parse("2027-01-02T09:15:00Z")
        val lesson = lesson("soon", "09:20", "10:00")
        val day = ScheduleDay(date = LocalDate.parse("2027-01-02"), lessons = listOf(lesson))

        val reminder = findNextWearLessonReminder(listOf(day), now, leadMinutes = 10)

        assertEquals(now.toEpochMilliseconds(), reminder?.notificationAtEpochMillis)
    }

    @Test
    fun doesNotScheduleTheSameLessonTwiceAfterItsReminderWasSent() {
        val now = Instant.parse("2027-01-02T08:45:00Z")
        val lesson = lesson("math", "09:20", "10:00")
        val day = ScheduleDay(date = LocalDate.parse("2027-01-02"), lessons = listOf(lesson))

        val reminder = findNextWearLessonReminder(
            days = listOf(day),
            now = now,
            leadMinutes = 10,
            lastSentLessonKey = "2027-01-02:math",
        )

        assertNull(reminder)
    }

    @Test(expected = IllegalArgumentException::class)
    fun rejectsUnsupportedReminderLeadTimes() {
        WearNotificationSettings(lessonLeadMinutes = 7).validated()
    }

    private fun lesson(
        id: String,
        start: String,
        end: String,
    ) = Lesson(
        id = id,
        subject = "Wiskunde",
        room = "B.12",
        startTime = start,
        endTime = end,
        status = LessonStatus.scheduled,
        source = ProviderId.somtoday,
        startAt = Instant.parse("2027-01-02T${start}:00Z"),
        endAt = Instant.parse("2027-01-02T${end}:00Z"),
        timezone = "Europe/Amsterdam",
    )
}
