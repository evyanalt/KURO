package com.evyan.kuro.core

import kotlinx.datetime.LocalDate

data class ProviderCapabilities(
    val timetableRange: Boolean,
    val homework: Boolean,
    val cancellation: Boolean,
    val replacement: Boolean,
    val grades: Boolean,
)

sealed interface ProviderError {
    val message: String

    data class Authentication(override val message: String) : ProviderError
    data class Network(override val message: String) : ProviderError
    data class Api(val statusCode: Int, override val message: String) : ProviderError
    data class Parsing(override val message: String) : ProviderError
    data class RateLimited(val retryAfterSeconds: Long?, override val message: String) : ProviderError
    data class Pagination(override val message: String) : ProviderError
    data class Unavailable(override val message: String) : ProviderError
}

sealed interface ProviderResult<out T> {
    data class Success<T>(val value: T, val warnings: List<ScheduleWarning> = emptyList()) :
        ProviderResult<T>

    data class Failure(val error: ProviderError) : ProviderResult<Nothing>
}

interface ScheduleProvider {
    val id: ProviderId
    val capabilities: ProviderCapabilities

    suspend fun fetchTimetable(
        startDate: LocalDate,
        endDate: LocalDate,
    ): ProviderResult<TimetableSnapshot>

    suspend fun fetchHomework(
        startDate: LocalDate,
        endDate: LocalDate,
    ): ProviderResult<HomeworkSnapshot>

    suspend fun fetchGrades(): ProviderResult<GradeSnapshot> =
        ProviderResult.Failure(ProviderError.Unavailable("This provider does not expose grades."))
}
