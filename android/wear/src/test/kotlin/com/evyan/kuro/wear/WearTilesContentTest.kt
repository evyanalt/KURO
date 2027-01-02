package com.evyan.kuro.wear

import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ProviderId
import com.evyan.kuro.core.ScheduleDay
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Test

class WearTilesContentTest {
    @Test
    fun nextLessonTilePutsRoomBeforeSubjectAndShowsCurrentLessonState() {
        val now = Instant.parse("2027-01-02T09:15:00Z")
        val day = day("2027-01-02", lesson("math", "09:00", "10:00", room = null, rooms = listOf("B.12")))

        val lines = nextLessonTileLines(
            snapshot = null,
            lessons = listOf(day to day.lessons.single()),
            today = day.date,
            now = now,
        )

        assertEquals("NU BEZIG", lines[0].text)
        assertEquals("B.12", lines[1].text)
        assertEquals(TileTextStyle.location, lines[1].style)
        assertEquals("Wiskunde", lines[2].text)
    }

    @Test
    fun timetableTileIdentifiesLessonsOnLaterDaysAndTheirRooms() {
        val today = LocalDate.parse("2027-01-02")
        val tomorrow = day(
            "2027-01-03",
            lesson("science", "08:00", "09:00", date = "2027-01-03", room = "Lab 2"),
        )
        val now = Instant.parse("2027-01-02T14:00:00Z")

        val lines = timetableTileLines(
            snapshot = null,
            lessons = listOf(tomorrow to tomorrow.lessons.single()),
            today = today,
            now = now,
        )

        assertEquals("KOMENDE LESSEN", lines[0].text)
        assertEquals("ZONDAG · 08:00 · Wiskunde", lines[1].text)
        assertEquals("Lab 2", lines[2].text)
    }

    private fun day(date: String, vararg lessons: Lesson) =
        ScheduleDay(date = LocalDate.parse(date), lessons = lessons.toList())

    private fun lesson(
        id: String,
        start: String,
        end: String,
        date: String = "2027-01-02",
        room: String? = "Lokaal 1",
        rooms: List<String>? = null,
    ) = Lesson(
        id = id,
        subject = "Wiskunde",
        room = room,
        rooms = rooms,
        startTime = start,
        endTime = end,
        status = LessonStatus.scheduled,
        source = ProviderId.somtoday,
        startAt = Instant.parse("${date}T${start}:00Z"),
        endAt = Instant.parse("${date}T${end}:00Z"),
        timezone = "Europe/Amsterdam",
    )
}
