package com.evyan.kuro

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.evyan.kuro.widget.ScheduleWidgetUpdater
import kotlinx.datetime.Clock
import kotlinx.datetime.DatePeriod
import kotlinx.datetime.TimeZone
import kotlinx.datetime.plus
import kotlinx.datetime.todayIn
import java.util.concurrent.TimeUnit

class KuroRefreshWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val kuro = applicationContext as KuroApplication
        val somtodayAccountId = kuro.credentials.read()?.accountId
        val hasZermelo = kuro.zermeloCredentials.read() != null
        if (somtodayAccountId == null && !hasZermelo) return Result.success()
        val start = Clock.System.todayIn(TimeZone.currentSystemDefault())
        val end = start.plus(DatePeriod(days = 21))
        var refreshSucceeded = true
        if (somtodayAccountId != null) {
            val result = kuro.repository.refresh(somtodayAccountId, start, end)
            refreshSucceeded = result.timetableUpdated && result.homeworkUpdated
        }
        if (hasZermelo) {
            val result = kuro.zermeloRepository.refresh(start, end)
            refreshSucceeded = refreshSucceeded && result.freshness == com.evyan.kuro.androiddata.DataFreshness.fresh
        }
        ScheduleWidgetUpdater.updateAll(applicationContext)
        return if (refreshSucceeded) Result.success() else Result.retry()
    }
}

object KuroRefreshScheduler {
    private const val UNIQUE_WORK_NAME = "kuro-somtoday-refresh"

    fun schedule(context: Context) {
        val request = PeriodicWorkRequestBuilder<KuroRefreshWorker>(6, TimeUnit.HOURS)
            .setConstraints(
                Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build(),
            )
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            UNIQUE_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            request,
        )
    }
}
