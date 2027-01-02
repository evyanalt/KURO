package com.evyan.kuro.androiddata

import com.evyan.kuro.core.HomeworkSnapshot
import com.evyan.kuro.core.HomeworkPageCursor
import com.evyan.kuro.core.GradeSnapshot
import com.evyan.kuro.core.ProviderResult
import com.evyan.kuro.core.TimetableSnapshot
import com.evyan.kuro.somtoday.SomtodayApi
import kotlinx.coroutines.CancellationException
import kotlinx.datetime.LocalDate
import kotlinx.datetime.Instant

enum class DataFreshness {
    fresh,
    cached,
    unavailable,
}

data class ResourceState<T>(
    val data: T?,
    val freshness: DataFreshness,
    val error: String? = null,
)

data class RefreshResult(
    val timetable: ResourceState<TimetableSnapshot>,
    val homework: ResourceState<HomeworkSnapshot>,
    val timetableUpdated: Boolean,
    val homeworkUpdated: Boolean,
)

class KuroRepository(
    private val credentialStore: EncryptedSomtodayCredentialStore,
    private val snapshotStore: AndroidSnapshotStore,
    private val apiFactory: (accountId: String) -> SomtodayApi?,
) {
    fun cachedTimetable(accountId: String): ResourceState<TimetableSnapshot> =
        snapshotStore.readTimetable(accountId)?.let {
            ResourceState(it, DataFreshness.cached)
        } ?: ResourceState(null, DataFreshness.unavailable)

    fun cachedHomework(accountId: String): ResourceState<HomeworkSnapshot> =
        snapshotStore.readHomework(accountId)?.let {
            ResourceState(it, DataFreshness.cached)
        } ?: ResourceState(null, DataFreshness.unavailable)

    suspend fun loadMoreHomework(
        accountId: String,
        startDate: LocalDate,
        endDate: LocalDate,
        cursor: HomeworkPageCursor,
    ): ResourceState<HomeworkSnapshot> {
        val cached = cachedHomework(accountId)
        val api = if (credentialStore.read(accountId) == null) null else apiFactory(accountId)
        if (api == null) return stale(cached, "Somtoday is disconnected.")
        return try {
            when (val result = api.fetchHomeworkPage(startDate, endDate, cursor)) {
                is ProviderResult.Success -> {
                    val previous = cached.data?.takeIf {
                        startDate >= it.startDate && endDate <= it.endDate
                    }
                    val assignments = (previous?.assignments.orEmpty() + result.value.assignments)
                        .associateBy { it.id }
                        .values
                        .sortedWith(compareBy({ it.dueAt ?: Instant.DISTANT_FUTURE }, { it.title }))
                    val snapshot = result.value.copy(
                        assignments = assignments,
                        warnings = (previous?.warnings.orEmpty() + result.value.warnings).distinct(),
                        revision = assignments.joinToString("|") { "${it.id}:${it.dueAt}:${it.completed}" },
                    )
                    snapshotStore.writeHomework(snapshot)
                    ResourceState(
                        snapshot,
                        DataFreshness.fresh,
                        result.warnings.firstOrNull()?.message,
                    )
                }
                is ProviderResult.Failure -> stale(cached, result.error.message)
            }
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            stale(cached, "Homework could not be loaded.")
        }
    }

    fun cachedGrades(accountId: String): ResourceState<GradeSnapshot> =
        snapshotStore.readGrades(accountId)?.let {
            ResourceState(it, DataFreshness.cached)
        } ?: ResourceState(null, DataFreshness.unavailable)

    suspend fun refreshGrades(accountId: String): ResourceState<GradeSnapshot> {
        val api = if (credentialStore.read(accountId) == null) null else apiFactory(accountId)
        if (api == null) return stale(cachedGrades(accountId), "Somtoday is disconnected.")
        return try {
            when (val result = api.fetchGrades()) {
                is ProviderResult.Success -> {
                    snapshotStore.writeGrades(result.value)
                    ResourceState(
                        result.value,
                        DataFreshness.fresh,
                        result.warnings.firstOrNull()?.message,
                    )
                }
                is ProviderResult.Failure -> stale(cachedGrades(accountId), result.error.message)
            }
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            stale(cachedGrades(accountId), "Grades refresh failed unexpectedly.")
        }
    }

    suspend fun refresh(
        accountId: String,
        startDate: LocalDate,
        endDate: LocalDate,
    ): RefreshResult {
        val credential = credentialStore.read(accountId)
        val api = if (credential == null) null else apiFactory(accountId)
        if (api == null) {
            val reason = "Somtoday is disconnected."
            return RefreshResult(
                stale(cachedTimetable(accountId), reason),
                stale(cachedHomework(accountId), reason),
                timetableUpdated = false,
                homeworkUpdated = false,
            )
        }

        val timetable = try {
            when (val result = api.fetchTimetable(startDate, endDate)) {
                is ProviderResult.Success -> {
                    snapshotStore.writeTimetable(result.value)
                    ResourceState(result.value, DataFreshness.fresh)
                }
                is ProviderResult.Failure -> stale(cachedTimetable(accountId), result.error.message)
            }
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            stale(cachedTimetable(accountId), "Timetable refresh failed unexpectedly.")
        }
        val homework = try {
            when (val result = api.fetchHomework(startDate, endDate)) {
                is ProviderResult.Success -> {
                    snapshotStore.writeHomework(result.value)
                    ResourceState(result.value, DataFreshness.fresh, result.warnings.firstOrNull()?.message)
                }
                is ProviderResult.Failure -> stale(cachedHomework(accountId), result.error.message)
            }
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            stale(cachedHomework(accountId), "Homework refresh failed unexpectedly.")
        }
        return RefreshResult(
            timetable = timetable,
            homework = homework,
            timetableUpdated = timetable.freshness == DataFreshness.fresh,
            homeworkUpdated = homework.freshness == DataFreshness.fresh,
        )
    }

    fun disconnect(accountId: String) {
        credentialStore.clear()
        snapshotStore.clearAccount(accountId)
    }

    private fun <T> stale(cached: ResourceState<T>, error: String): ResourceState<T> =
        if (cached.data != null) cached.copy(error = error)
        else ResourceState(null, DataFreshness.unavailable, error)
}
