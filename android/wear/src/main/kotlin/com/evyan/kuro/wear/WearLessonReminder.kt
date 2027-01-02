package com.evyan.kuro.wear

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.datetime.Clock
import kotlinx.datetime.TimeZone
import kotlinx.datetime.todayIn
import java.util.concurrent.TimeUnit

class WearLessonReminderWorker(
    context: Context,
    parameters: WorkerParameters,
) : CoroutineWorker(context, parameters) {
    override suspend fun doWork(): Result {
        val settingsStore = WearNotificationSettingsStore(applicationContext)
        val settings = settingsStore.read()
        if (!settings.lessonRemindersEnabled) return Result.success()
        if (!WearLessonNotifications.isAllowed(applicationContext)) {
            Log.w(TAG, "Lesson reminder skipped because watch notifications are not allowed.")
            WearReminderScheduler.cancel(applicationContext)
            return Result.success()
        }

        val snapshot = WearAccountStore(applicationContext).timetable() ?: return Result.success()
        val now = Clock.System.now()
        val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
        val reminder = findNextWearLessonReminder(
            days = snapshot.days.filter { it.date >= today },
            now = now,
            leadMinutes = settings.lessonLeadMinutes,
            lastSentLessonKey = settingsStore.lastSentLessonKey(),
        ) ?: return Result.success()

        if (reminder.notificationAtEpochMillis > now.toEpochMilliseconds()) {
            WearReminderScheduler.scheduleNext(applicationContext)
            return Result.success()
        }

        try {
            WearLessonNotifications.show(
                context = applicationContext,
                lesson = reminder.lesson,
                leadMinutes = settings.lessonLeadMinutes,
                notificationId = reminder.key.hashCode() and Int.MAX_VALUE,
            )
        } catch (error: SecurityException) {
            Log.w(TAG, "Unable to post a lesson reminder because notification permission was revoked.", error)
            WearReminderScheduler.cancel(applicationContext)
            return Result.success()
        }
        settingsStore.markLessonSent(reminder.key)
        WearReminderScheduler.scheduleNext(applicationContext)
        return Result.success()
    }

    companion object {
    }
}

object WearReminderScheduler {
    private const val UNIQUE_WORK_NAME = "next-wear-lesson-reminder"

    fun scheduleNext(context: Context) {
        val appContext = context.applicationContext
        val settingsStore = WearNotificationSettingsStore(appContext)
        val settings = settingsStore.read()
        if (!settings.lessonRemindersEnabled || !WearLessonNotifications.isAllowed(appContext)) {
            cancel(appContext)
            return
        }

        val snapshot = WearAccountStore(appContext).timetable()
        if (snapshot == null) {
            cancel(appContext)
            return
        }
        val now = Clock.System.now()
        val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
        val reminder = findNextWearLessonReminder(
            days = snapshot.days.filter { it.date >= today },
            now = now,
            leadMinutes = settings.lessonLeadMinutes,
            lastSentLessonKey = settingsStore.lastSentLessonKey(),
        )
        if (reminder == null) {
            cancel(appContext)
            return
        }

        val delayMillis = (reminder.notificationAtEpochMillis - now.toEpochMilliseconds()).coerceAtLeast(0)
        val request = OneTimeWorkRequestBuilder<WearLessonReminderWorker>()
            .setInitialDelay(delayMillis, TimeUnit.MILLISECONDS)
            .build()
        WorkManager.getInstance(appContext)
            .enqueueUniqueWork(UNIQUE_WORK_NAME, ExistingWorkPolicy.REPLACE, request)
    }

    fun cancel(context: Context) {
        WorkManager.getInstance(context.applicationContext).cancelUniqueWork(UNIQUE_WORK_NAME)
    }
}

object WearLessonNotifications {
    const val CHANNEL_ID = "kuro-wear-lessons"
    private const val CHANNEL_NAME = "Lesherinneringen"

    fun isAllowed(context: Context): Boolean {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return manager.areNotificationsEnabled() &&
            (Build.VERSION.SDK_INT < 33 ||
                context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
    }

    fun ensureChannel(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply {
                description = "Meldingen vóór de volgende les."
            },
        )
    }

    fun show(
        context: Context,
        lesson: Lesson,
        leadMinutes: Int,
        notificationId: Int,
    ) {
        ensureChannel(context)
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val openApp = Intent(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val contentIntent = PendingIntent.getActivity(
            context,
            notificationId,
            openApp,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val subject = lesson.subjectLabel()
        val room = lesson.locationLabel()
        val body = "$subject · $room · ${lesson.startTime.take(5)}"
        val notification = Notification.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Les begint over $leadMinutes min")
            .setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setLocalOnly(true)
            .setAutoCancel(true)
            .setContentIntent(contentIntent)
            .build()
        manager.notify(notificationId, notification)
    }
}

class WearScheduleTimeChangeReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action in TIME_CHANGE_ACTIONS) {
            WearReminderScheduler.scheduleNext(context)
        }
    }

    companion object {
        private val TIME_CHANGE_ACTIONS = setOf(
            Intent.ACTION_DATE_CHANGED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
        )
    }
}

private const val TAG = "KURO-Wear"
