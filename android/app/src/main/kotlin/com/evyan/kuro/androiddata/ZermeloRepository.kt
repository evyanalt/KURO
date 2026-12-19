package com.evyan.kuro.androiddata

import com.evyan.kuro.core.ProviderResult
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.datetime.Clock
import kotlinx.datetime.LocalDate

data class ZermeloResource(
    val snapshot: TimetableSnapshot?,
    val freshness: DataFreshness,
    val error: String? = null,
    val lastSuccessfulUpdate: String? = null,
)

class ZermeloRepository(
    private val credentials: EncryptedZermeloCredentialStore,
    private val snapshots: AndroidSnapshotStore,
    private val api: ZermeloApi,
) {
    fun cachedTimetable(): ZermeloResource =
        snapshots.readTimetable(ACCOUNT_ID)?.let {
            ZermeloResource(it, DataFreshness.cached, lastSuccessfulUpdate = it.fetchedAt.toString())
        } ?: ZermeloResource(null, DataFreshness.unavailable)

    suspend fun timetable(startDate: LocalDate, endDate: LocalDate): ZermeloResource {
        val cached = cachedTimetable()
        val snapshot = cached.snapshot
        if (
            snapshot != null
            && snapshot.covers(startDate, endDate)
            && Clock.System.now().toEpochMilliseconds() - snapshot.fetchedAt.toEpochMilliseconds() < FRESH_FOR_MILLISECONDS
        ) {
            return cached.copy(freshness = DataFreshness.fresh)
        }
        return refresh(startDate, endDate)
    }

    suspend fun refresh(startDate: LocalDate, endDate: LocalDate): ZermeloResource {
        if (credentials.read() == null) return stale(cachedTimetable(), "Zermelo is not connected.")
        return try {
            when (val result = api.fetchTimetable(startDate, endDate)) {
                is ProviderResult.Success -> {
                    snapshots.writeTimetable(result.value)
                    ZermeloResource(
                        result.value,
                        DataFreshness.fresh,
                        lastSuccessfulUpdate = result.value.fetchedAt.toString(),
                    )
                }
                is ProviderResult.Failure -> stale(cachedTimetable(), result.error.message)
            }
        } catch (error: kotlinx.coroutines.CancellationException) {
            throw error
        } catch (_: Exception) {
            stale(cachedTimetable(), "Zermelo timetable refresh failed unexpectedly.")
        }
    }

    fun disconnect() {
        credentials.clear()
        snapshots.clearAccount(ACCOUNT_ID)
    }

    private fun stale(cached: ZermeloResource, error: String): ZermeloResource =
        if (cached.snapshot != null) cached.copy(freshness = DataFreshness.cached, error = error)
        else ZermeloResource(null, DataFreshness.unavailable, error)

    private fun TimetableSnapshot.covers(start: LocalDate, end: LocalDate): Boolean =
        start >= startDate && end <= endDate

    companion object {
        const val ACCOUNT_ID = "zermelo-account"
        private const val FRESH_FOR_MILLISECONDS = 5 * 60 * 1000
    }
}
