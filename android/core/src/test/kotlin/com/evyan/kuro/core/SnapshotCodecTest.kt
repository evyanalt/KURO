package com.evyan.kuro.core

import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SnapshotCodecTest {
    @Test
    fun timetableUsesIsoDatesAndToleratesUnknownFields() {
        val snapshot = TimetableSnapshot(
            snapshotId = "snapshot-1",
            providerId = ProviderId.somtoday,
            accountId = "account-1",
            startDate = LocalDate.parse("2026-12-21"),
            endDate = LocalDate.parse("2026-12-21"),
            fetchedAt = Instant.parse("2026-12-19T13:00:00Z"),
            revision = "r1",
            timezone = "Europe/Amsterdam",
            completeness = "full",
            warnings = emptyList(),
            days = listOf(ScheduleDay(LocalDate.parse("2026-12-21"), emptyList())),
        )
        val encoded = SnapshotCodec.encode(snapshot)
        assertEquals(true, encoded.contains("\"startDate\":\"2026-12-21\""))
        assertEquals(snapshot, SnapshotCodec.decodeTimetable(encoded.replace(
            "\"revision\":\"r1\"",
            "\"revision\":\"r1\",\"futureField\":true",
        )))
    }

    @Test
    fun optionalHomeworkFieldsRemainAbsent() {
        val assignment = HomeworkAssignment(
            id = "hw-1",
            providerId = ProviderId.somtoday,
            accountId = "account-1",
            title = "Reading",
            completionSource = "provider",
            updatedAt = Instant.parse("2026-12-19T13:00:00Z"),
        )
        val snapshot = HomeworkSnapshot(
            snapshotId = "homework-1",
            providerId = ProviderId.somtoday,
            accountId = "account-1",
            startDate = LocalDate.parse("2026-12-21"),
            endDate = LocalDate.parse("2026-12-25"),
            fetchedAt = Instant.parse("2026-12-19T13:00:00Z"),
            revision = "h1",
            completeness = "full",
            warnings = emptyList(),
            assignments = listOf(assignment),
        )
        val restored = SnapshotCodec.decodeHomework(SnapshotCodec.encode(snapshot))
        assertNull(restored.assignments.single().dueAt)
        assertNull(restored.assignments.single().completed)
    }

    @Test
    fun gradeSnapshotRoundTripsProviderRecords() {
        val grade = GradeRecord(
            id = "somtoday:account-1:101",
            subject = "Math",
            title = "Toetskolom",
            score = 7.1,
            maxScore = 10.0,
            weight = 1.0,
            date = LocalDate.parse("2026-12-19"),
            source = ProviderId.somtoday,
            providerId = "101",
        )
        val snapshot = GradeSnapshot(
            snapshotId = "grades-1",
            providerId = ProviderId.somtoday,
            accountId = "account-1",
            fetchedAt = Instant.parse("2026-12-19T13:00:00Z"),
            completeness = "full",
            warnings = emptyList(),
            grades = listOf(grade),
        )

        assertEquals(snapshot, SnapshotCodec.decodeGrades(SnapshotCodec.encode(snapshot)))
    }
}
