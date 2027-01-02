package com.evyan.kuro.wear

import android.content.Context
import android.util.Log
import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ScheduleDay
import kotlinx.datetime.Instant

data class WearNotificationSettings(
    val lessonRemindersEnabled: Boolean = false,
    val lessonLeadMinutes: Int = DEFAULT_LEAD_MINUTES,
) {
    fun validated(): WearNotificationSettings {
        require(lessonLeadMinutes in ALLOWED_LEAD_MINUTES) {
            "Lesson reminder lead time must be 5, 10, 15, or 30 minutes."
        }
        return this
    }

    companion object {
        const val DEFAULT_LEAD_MINUTES = 10
        val ALLOWED_LEAD_MINUTES = setOf(5, 10, 15, 30)
    }
}

class WearNotificationSettingsStore(context: Context) {
    private val preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

    fun read(): WearNotificationSettings {
        val settings = WearNotificationSettings(
            lessonRemindersEnabled = preferences.getBoolean(ENABLED_KEY, false),
            lessonLeadMinutes = preferences.getInt(LEAD_MINUTES_KEY, WearNotificationSettings.DEFAULT_LEAD_MINUTES),
        )
        return try {
            settings.validated()
        } catch (error: IllegalArgumentException) {
            Log.e(TAG, "Discarding invalid Wear OS notification settings.", error)
            check(preferences.edit().clear().commit()) {
                "Unable to reset invalid Wear OS notification settings."
            }
            WearNotificationSettings()
        }
    }

    fun save(settings: WearNotificationSettings) {
        val validated = settings.validated()
        check(
            preferences.edit()
                .putBoolean(ENABLED_KEY, validated.lessonRemindersEnabled)
                .putInt(LEAD_MINUTES_KEY, validated.lessonLeadMinutes)
                .commit(),
        ) { "Unable to save Wear OS notification settings." }
    }

    fun lastSentLessonKey(): String? = preferences.getString(LAST_SENT_LESSON_KEY, null)

    fun markLessonSent(key: String) {
        check(preferences.edit().putString(LAST_SENT_LESSON_KEY, key).commit()) {
            "Unable to save the last Wear OS lesson reminder."
        }
    }

    companion object {
        private const val TAG = "KURO-Wear"
        private const val PREFERENCES = "kuro_wear_notification_settings"
        private const val ENABLED_KEY = "lesson_reminders_enabled"
        private const val LEAD_MINUTES_KEY = "lesson_lead_minutes"
        private const val LAST_SENT_LESSON_KEY = "last_sent_lesson"
    }
}

internal data class WearLessonReminder(
    val day: ScheduleDay,
    val lesson: Lesson,
    val notificationAtEpochMillis: Long,
) {
    val key: String get() = "${day.date}:${lesson.id}"
}

internal fun findNextWearLessonReminder(
    days: List<ScheduleDay>,
    now: Instant,
    leadMinutes: Int,
    lastSentLessonKey: String? = null,
): WearLessonReminder? {
    require(leadMinutes in WearNotificationSettings.ALLOWED_LEAD_MINUTES)
    val nowMillis = now.toEpochMilliseconds()
    val leadMillis = leadMinutes * MILLIS_PER_MINUTE
    return days.asSequence()
        .flatMap { day -> day.lessons.asSequence().map { lesson -> day to lesson } }
        .filter { (_, lesson) ->
            lesson.status != LessonStatus.cancelled
                && lesson.startAt.toEpochMilliseconds() > nowMillis
        }
        .map { (day, lesson) ->
            WearLessonReminder(
                day = day,
                lesson = lesson,
                notificationAtEpochMillis = maxOf(
                    nowMillis,
                    lesson.startAt.toEpochMilliseconds() - leadMillis,
                ),
            )
        }
        .filter { it.key != lastSentLessonKey }
        .minByOrNull(WearLessonReminder::notificationAtEpochMillis)
}

private const val MILLIS_PER_MINUTE = 60_000L
