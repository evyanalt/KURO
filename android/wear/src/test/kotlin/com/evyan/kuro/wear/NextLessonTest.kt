package com.evyan.kuro.wear

import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ProviderId
import com.evyan.kuro.core.ScheduleDay
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Test

class NextLessonTest {
    @Test
    fun selectsTheEarliestLessonThatHasNotEndedAcrossDays() {
        val now = Instant.parse("2027-01-02T08:45:00Z")
        val ended = lesson("ended", "08:00", "08:30")
        val next = lesson("next", "09:00", "09:45")
        val later = lesson("later", "10:00", "10:45", "2027-01-03")
        val today = day("2027-01-02", ended, next)
        val tomorrow = day("2027-01-03", later)

        val selected = findNextLesson(listOf(tomorrow, today), now)

        assertEquals(today.date, selected?.first?.date)
        assertEquals("next", selected?.second?.id)
    }

    private fun day(date: String, vararg lessons: Lesson) =
        ScheduleDay(date = LocalDate.parse(date), lessons = lessons.toList())

    private fun lesson(
        id: String,
        start: String,
        end: String,
        date: String = "2027-01-02",
    ) = Lesson(
        id = id,
        subject = "Wiskunde",
        room = id,
        startTime = start,
        endTime = end,
        status = LessonStatus.scheduled,
        source = ProviderId.somtoday,
        startAt = Instant.parse("${date}T${start}:00Z"),
        endAt = Instant.parse("${date}T${end}:00Z"),
        timezone = "Europe/Amsterdam",
    )
}
