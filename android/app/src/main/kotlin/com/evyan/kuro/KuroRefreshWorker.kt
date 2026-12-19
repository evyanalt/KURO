package com.evyan.kuro

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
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
        val accountId = kuro.credentials.read()?.accountId ?: return Result.success()
        val start = Clock.System.todayIn(TimeZone.currentSystemDefault())
        val end = start.plus(DatePeriod(days = 21))
        val result = kuro.repository.refresh(accountId, start, end)
        return if (
            result.timetableUpdated && result.homeworkUpdated
        ) {
            Result.success()
        } else {
            Result.retry()
        }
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
