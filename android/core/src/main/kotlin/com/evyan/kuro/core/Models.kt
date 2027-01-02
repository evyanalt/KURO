package com.evyan.kuro.core

import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalTime
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder

object LocalDateIsoSerializer : KSerializer<LocalDate> {
    override val descriptor: SerialDescriptor =
        PrimitiveSerialDescriptor("LocalDate", PrimitiveKind.STRING)

    override fun serialize(encoder: Encoder, value: LocalDate) {
        encoder.encodeString(value.toString())
    }

    override fun deserialize(decoder: Decoder): LocalDate =
        try {
            LocalDate.parse(decoder.decodeString())
        } catch (error: IllegalArgumentException) {
            throw SerializationException("Invalid ISO local date", error)
        }
}

object InstantIsoSerializer : KSerializer<Instant> {
    override val descriptor: SerialDescriptor =
        PrimitiveSerialDescriptor("Instant", PrimitiveKind.STRING)

    override fun serialize(encoder: Encoder, value: Instant) {
        encoder.encodeString(value.toString())
    }

    override fun deserialize(decoder: Decoder): Instant =
        try {
            Instant.parse(decoder.decodeString())
        } catch (error: IllegalArgumentException) {
            throw SerializationException("Invalid ISO instant", error)
        }
}

object LocalTimeIsoSerializer : KSerializer<LocalTime> {
    override val descriptor: SerialDescriptor =
        PrimitiveSerialDescriptor("LocalTime", PrimitiveKind.STRING)

    override fun serialize(encoder: Encoder, value: LocalTime) {
        encoder.encodeString(value.toString())
    }

    override fun deserialize(decoder: Decoder): LocalTime =
        try {
            LocalTime.parse(decoder.decodeString())
        } catch (error: IllegalArgumentException) {
            throw SerializationException("Invalid ISO local time", error)
        }
}

@Serializable
enum class ProviderId {
    somtoday,
    zermelo,
    mock,
}

@Serializable
enum class LessonStatus {
    scheduled,
    changed,
    cancelled,
    added,
    moved,
}

@Serializable
data class ProviderReference(
    val providerId: ProviderId,
    val accountId: String,
    val providerAppointmentId: String? = null,
    val providerVersion: String? = null,
    val sourceChangedAt: String? = null,
)

@Serializable
data class Lesson(
    val id: String,
    val period: Int? = null,
    val subject: String? = null,
    val teacher: String? = null,
    val room: String? = null,
    val startTime: String,
    val endTime: String,
    val status: LessonStatus,
    val note: String? = null,
    val subjects: List<String>? = null,
    val teachers: List<String>? = null,
    val rooms: List<String>? = null,
    val groups: List<String>? = null,
    val source: ProviderId,
    val providerId: String? = null,
    val providerReference: ProviderReference? = null,
    @Serializable(with = InstantIsoSerializer::class)
    val startAt: Instant,
    @Serializable(with = InstantIsoSerializer::class)
    val endAt: Instant,
    val timezone: String,
)

@Serializable
data class ScheduleWarning(
    val code: String,
    val section: String,
    val message: String,
    val retryAt: String? = null,
)

@Serializable
data class ScheduleDay(
    @Serializable(with = LocalDateIsoSerializer::class)
    val date: LocalDate,
    val lessons: List<Lesson>,
    val freshness: String? = null,
    val lastSuccessfulUpdate: String? = null,
    val partial: Boolean = false,
    val warnings: List<ScheduleWarning> = emptyList(),
    val providerId: ProviderId? = null,
)

@Serializable
data class TimetableSnapshot(
    val modelSchemaVersion: Int = 1,
    val snapshotId: String,
    val providerId: ProviderId,
    val accountId: String,
    @Serializable(with = LocalDateIsoSerializer::class)
    val startDate: LocalDate,
    @Serializable(with = LocalDateIsoSerializer::class)
    val endDate: LocalDate,
    @Serializable(with = InstantIsoSerializer::class)
    val fetchedAt: Instant,
    val expiresAt: String? = null,
    val revision: String,
    val timezone: String,
    val completeness: String,
    val warnings: List<ScheduleWarning>,
    val days: List<ScheduleDay>,
)

@Serializable
data class HomeworkAssignment(
    val id: String,
    val providerId: ProviderId,
    val accountId: String,
    val providerAssignmentId: String? = null,
    val providerVersion: String? = null,
    val title: String,
    val description: String? = null,
    val subject: String? = null,
    @Serializable(with = InstantIsoSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = InstantIsoSerializer::class)
    val dueAt: Instant? = null,
    @Serializable(with = LocalDateIsoSerializer::class)
    val dueDate: LocalDate? = null,
    val completed: Boolean? = null,
    val completionSource: String,
    @Serializable(with = InstantIsoSerializer::class)
    val updatedAt: Instant,
)

@Serializable
data class HomeworkPageCursor(
    val appointmentOffset: Int? = null,
    val dayOffset: Int? = null,
    val weekOffset: Int? = null,
)

@Serializable
data class HomeworkSnapshot(
    val modelSchemaVersion: Int = 1,
    val snapshotId: String,
    val providerId: ProviderId,
    val accountId: String,
    @Serializable(with = LocalDateIsoSerializer::class)
    val startDate: LocalDate,
    @Serializable(with = LocalDateIsoSerializer::class)
    val endDate: LocalDate,
    @Serializable(with = InstantIsoSerializer::class)
    val fetchedAt: Instant,
    val expiresAt: String? = null,
    val revision: String,
    val completeness: String,
    val warnings: List<ScheduleWarning>,
    val assignments: List<HomeworkAssignment>,
    val nextPage: HomeworkPageCursor? = null,
)

@Serializable
data class GradeRecord(
    val id: String,
    val subject: String,
    val title: String,
    val score: Double,
    val maxScore: Double,
    val weight: Double,
    @Serializable(with = LocalDateIsoSerializer::class)
    val date: LocalDate,
    val source: ProviderId,
    val providerId: String? = null,
)

@Serializable
data class GradeSnapshot(
    val modelSchemaVersion: Int = 1,
    val snapshotId: String,
    val providerId: ProviderId,
    val accountId: String,
    @Serializable(with = InstantIsoSerializer::class)
    val fetchedAt: Instant,
    val completeness: String,
    val warnings: List<ScheduleWarning>,
    val grades: List<GradeRecord>,
)

@Serializable
data class CacheMetadata(
    val freshness: String,
    @Serializable(with = InstantIsoSerializer::class)
    val lastSuccessfulUpdate: Instant?,
)
