package com.evyan.kuro.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import com.evyan.kuro.KuroApplication
import com.evyan.kuro.MainActivity
import com.evyan.kuro.R
import com.evyan.kuro.androiddata.ZermeloRepository
import com.evyan.kuro.core.ProviderId
import kotlinx.datetime.Clock
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime
import java.util.Locale

class NextLessonWidgetProvider : KuroAppWidgetProvider() {
    override fun update(
        context: Context,
        manager: AppWidgetManager,
        widgetIds: IntArray,
    ) = ScheduleWidgetUpdater.updateNext(context, manager, widgetIds)
}

class TodayScheduleWidgetProvider : KuroAppWidgetProvider() {
    override fun update(
        context: Context,
        manager: AppWidgetManager,
        widgetIds: IntArray,
    ) = ScheduleWidgetUpdater.updateToday(context, manager, widgetIds)
}

abstract class KuroAppWidgetProvider : AppWidgetProvider() {
    abstract fun update(
        context: Context,
        manager: AppWidgetManager,
        widgetIds: IntArray,
    )

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) = update(context, appWidgetManager, appWidgetIds)

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action in SYSTEM_TIME_ACTIONS) {
            val manager = AppWidgetManager.getInstance(context)
            update(
                context,
                manager,
                manager.getAppWidgetIds(ComponentName(context, javaClass)),
            )
        }
    }

    companion object {
        private val SYSTEM_TIME_ACTIONS = setOf(
            Intent.ACTION_DATE_CHANGED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
        )
    }
}

object ScheduleWidgetUpdater {
    fun updateAll(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        updateNext(
            context,
            manager,
            manager.getAppWidgetIds(ComponentName(context, NextLessonWidgetProvider::class.java)),
        )
        updateToday(
            context,
            manager,
            manager.getAppWidgetIds(ComponentName(context, TodayScheduleWidgetProvider::class.java)),
        )
    }

    fun updateNext(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
        if (widgetIds.isEmpty()) return
        val content = currentContent(context)
        widgetIds.forEach { widgetId ->
            val views = RemoteViews(context.packageName, R.layout.widget_next_lesson)
            views.setTextViewText(R.id.widget_date, content.dateLabel)
            views.setTextViewText(
                R.id.widget_title,
                context.getString(R.string.widget_next_heading),
            )
            views.setTextViewText(R.id.widget_updated, content.updatedLabel.orEmpty())
            views.setViewVisibility(
                R.id.widget_updated,
                if (content.updatedLabel == null) View.GONE else View.VISIBLE,
            )
            bindRows(views, NEXT_ROWS, content.nextLessons)
            val empty = content.nextEmptyMessage
            views.setTextViewText(R.id.widget_empty, empty.orEmpty())
            views.setViewVisibility(
                R.id.widget_empty,
                if (empty == null) View.GONE else View.VISIBLE,
            )
            views.setOnClickPendingIntent(
                R.id.widget_root,
                openAppIntent(
                    context,
                    widgetId,
                    if (content.hasProvider) {
                        "/schedule?date=${content.nextLessons.firstOrNull()?.date ?: content.date}"
                    } else {
                        "/login"
                    },
                ),
            )
            manager.updateAppWidget(widgetId, views)
        }
    }

    fun updateToday(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
        if (widgetIds.isEmpty()) return
        val content = currentContent(context)
        widgetIds.forEach { widgetId ->
            val views = RemoteViews(context.packageName, R.layout.widget_today_schedule)
            views.setTextViewText(
                R.id.widget_title,
                context.getString(R.string.widget_today_heading),
            )
            views.setTextViewText(R.id.widget_date, content.dateLabel)
            views.setTextViewText(R.id.widget_updated, content.updatedLabel.orEmpty())
            views.setViewVisibility(
                R.id.widget_updated,
                if (content.updatedLabel == null) View.GONE else View.VISIBLE,
            )
            bindRows(views, TODAY_ROWS, content.todayLessons)
            val empty = content.todayEmptyMessage
            views.setTextViewText(R.id.widget_empty, empty.orEmpty())
            views.setViewVisibility(
                R.id.widget_empty,
                if (empty == null) View.GONE else View.VISIBLE,
            )
            val overflow = if (content.remainingLessonCount > 0) {
                context.getString(R.string.widget_more_lessons, content.remainingLessonCount)
            } else {
                ""
            }
            views.setTextViewText(R.id.widget_more, overflow)
            views.setViewVisibility(
                R.id.widget_more,
                if (overflow.isEmpty()) View.GONE else View.VISIBLE,
            )
            views.setOnClickPendingIntent(
                R.id.widget_root,
                openAppIntent(
                    context,
                    widgetId,
                    if (content.hasProvider) "/schedule?date=${content.date}" else "/login",
                ),
            )
            manager.updateAppWidget(widgetId, views)
        }
    }

    private fun currentContent(context: Context): ScheduleWidgetContent {
        val kuro = context.applicationContext as KuroApplication
        val selectedProvider = WidgetSchedulePreferences.activeProvider(context)
        val somtodayConnected = kuro.credentials.read() != null
        val zermeloConnected = kuro.zermeloCredentials.read() != null
        val providerId = WidgetSchedulePreferences.resolveProvider(
            selectedProvider = selectedProvider,
            somtodayConnected = somtodayConnected,
            zermeloConnected = zermeloConnected,
        )
        if (providerId != selectedProvider) {
            WidgetSchedulePreferences.setActiveProvider(context, providerId)
        }
        val snapshot = when (providerId) {
            ProviderId.somtoday -> kuro.credentials.read()?.let {
                kuro.snapshots.readTimetable(it.accountId)
            }
            ProviderId.zermelo -> kuro.zermeloCredentials.read()?.let {
                kuro.snapshots.readTimetable(ZermeloRepository.ACCOUNT_ID)
            }
            ProviderId.mock -> null
        }
        val now = Clock.System.now()
        val date = now.toLocalDateTime(TimeZone.currentSystemDefault()).date
        val time = now.toLocalDateTime(TimeZone.currentSystemDefault()).time
        return ScheduleWidgetContent.create(
            days = snapshot?.days.orEmpty(),
            hasProvider = providerId != ProviderId.mock,
            hasSnapshot = snapshot != null,
            snapshotCoversToday = snapshot?.let { date >= it.startDate && date <= it.endDate } == true,
            date = date,
            now = time,
            fetchedAt = snapshot?.fetchedAt,
            locale = Locale.getDefault(),
        )
    }

    private fun bindRows(
        views: RemoteViews,
        rows: List<WidgetRowViews>,
        items: List<WidgetLessonItem>,
    ) {
        rows.forEachIndexed { index, row ->
            val item = items.getOrNull(index)
            views.setViewVisibility(row.container, if (item == null) View.GONE else View.VISIBLE)
            if (item != null) {
                views.setTextViewText(row.title, item.title)
                views.setTextViewText(row.detail, item.detail)
                views.setTextViewText(row.badge, item.badge.orEmpty())
                views.setViewVisibility(
                    row.badge,
                    if (item.badge == null) View.GONE else View.VISIBLE,
                )
            }
        }
    }

    private fun openAppIntent(
        context: Context,
        widgetId: Int,
        route: String,
    ): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            action = MainActivity.ACTION_OPEN_SCHEDULE
            putExtra(MainActivity.EXTRA_WIDGET_ROUTE, route)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            context,
            widgetId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private data class WidgetRowViews(
        val container: Int,
        val title: Int,
        val detail: Int,
        val badge: Int,
    )

    private val NEXT_ROWS = listOf(
        WidgetRowViews(R.id.widget_row_1, R.id.widget_subject_1, R.id.widget_detail_1, R.id.widget_badge_1),
        WidgetRowViews(R.id.widget_row_2, R.id.widget_subject_2, R.id.widget_detail_2, R.id.widget_badge_2),
        WidgetRowViews(R.id.widget_row_3, R.id.widget_subject_3, R.id.widget_detail_3, R.id.widget_badge_3),
    )

    private val TODAY_ROWS = listOf(
        WidgetRowViews(R.id.widget_row_1, R.id.widget_subject_1, R.id.widget_detail_1, R.id.widget_badge_1),
        WidgetRowViews(R.id.widget_row_2, R.id.widget_subject_2, R.id.widget_detail_2, R.id.widget_badge_2),
        WidgetRowViews(R.id.widget_row_3, R.id.widget_subject_3, R.id.widget_detail_3, R.id.widget_badge_3),
        WidgetRowViews(R.id.widget_row_4, R.id.widget_subject_4, R.id.widget_detail_4, R.id.widget_badge_4),
        WidgetRowViews(R.id.widget_row_5, R.id.widget_subject_5, R.id.widget_detail_5, R.id.widget_badge_5),
    )
}
