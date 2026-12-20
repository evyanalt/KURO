package com.evyan.kuro.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.os.Build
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
import kotlin.math.roundToInt
import java.util.Locale

class NextLessonWidgetProvider : KuroAppWidgetProvider() {
    override val widgetType = KuroWidgetType.nextLesson

    override fun update(
        context: Context,
        manager: AppWidgetManager,
        widgetIds: IntArray,
    ) = ScheduleWidgetUpdater.updateNext(context, manager, widgetIds)
}

class TodayScheduleWidgetProvider : KuroAppWidgetProvider() {
    override val widgetType = KuroWidgetType.todaySchedule

    override fun update(
        context: Context,
        manager: AppWidgetManager,
        widgetIds: IntArray,
    ) = ScheduleWidgetUpdater.updateToday(context, manager, widgetIds)
}

class CurrentLessonWidgetProvider : KuroAppWidgetProvider() {
    override val widgetType = KuroWidgetType.currentLesson

    override fun update(
        context: Context,
        manager: AppWidgetManager,
        widgetIds: IntArray,
    ) = ScheduleWidgetUpdater.updateCurrent(context, manager, widgetIds)
}

class SchoolDayEndWidgetProvider : KuroAppWidgetProvider() {
    override val widgetType = KuroWidgetType.schoolDayEnd

    override fun update(
        context: Context,
        manager: AppWidgetManager,
        widgetIds: IntArray,
    ) = ScheduleWidgetUpdater.updateSchoolDayEnd(context, manager, widgetIds)
}

abstract class KuroAppWidgetProvider : AppWidgetProvider() {
    abstract val widgetType: KuroWidgetType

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

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        super.onDeleted(context, appWidgetIds)
        appWidgetIds.forEach { widgetId ->
            WidgetConfigurationStore.delete(context, widgetType, widgetId)
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: android.os.Bundle,
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
        update(context, appWidgetManager, intArrayOf(appWidgetId))
    }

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
        updateCurrent(
            context,
            manager,
            manager.getAppWidgetIds(ComponentName(context, CurrentLessonWidgetProvider::class.java)),
        )
        updateSchoolDayEnd(
            context,
            manager,
            manager.getAppWidgetIds(ComponentName(context, SchoolDayEndWidgetProvider::class.java)),
        )
    }

    fun updateNext(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
        if (widgetIds.isEmpty()) return
        widgetIds.forEach { widgetId ->
            val configuration = WidgetConfigurationStore.read(context, KuroWidgetType.nextLesson, widgetId)
            val content = currentContent(context, configuration.showRoom)
            val views = RemoteViews(context.packageName, R.layout.widget_next_lesson)
            val colors = applyAppearance(context, manager, widgetId, views, configuration, NEXT_ROWS)
            views.setTextViewText(R.id.widget_date, content.dateLabel)
            views.setTextViewText(
                R.id.widget_title,
                context.getString(R.string.widget_next_heading),
            )
            views.setTextViewText(R.id.widget_updated, content.updatedLabel.orEmpty())
            views.setViewVisibility(
                R.id.widget_updated,
                if (content.updatedLabel == null || !configuration.showUpdatedAt) View.GONE else View.VISIBLE,
            )
            views.setViewVisibility(
                R.id.widget_date,
                if (configuration.showDate) View.VISIBLE else View.GONE,
            )
            bindRows(views, NEXT_ROWS, content.nextLessons, configuration, colors)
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
        widgetIds.forEach { widgetId ->
            val configuration = WidgetConfigurationStore.read(context, KuroWidgetType.todaySchedule, widgetId)
            val content = currentContent(context, configuration.showRoom)
            val views = RemoteViews(context.packageName, R.layout.widget_today_schedule)
            val colors = applyAppearance(context, manager, widgetId, views, configuration, TODAY_ROWS)
            views.setTextViewText(
                R.id.widget_title,
                context.getString(R.string.widget_today_heading),
            )
            views.setTextViewText(R.id.widget_date, content.dateLabel)
            views.setTextViewText(R.id.widget_updated, content.updatedLabel.orEmpty())
            views.setViewVisibility(
                R.id.widget_updated,
                if (content.updatedLabel == null || !configuration.showUpdatedAt) View.GONE else View.VISIBLE,
            )
            views.setViewVisibility(
                R.id.widget_date,
                if (configuration.showDate) View.VISIBLE else View.GONE,
            )
            bindRows(views, TODAY_ROWS, content.todayLessons, configuration, colors)
            val empty = content.todayEmptyMessage
            views.setTextViewText(R.id.widget_empty, empty.orEmpty())
            views.setViewVisibility(
                R.id.widget_empty,
                if (empty == null) View.GONE else View.VISIBLE,
            )
            val overflow = if (content.remainingLessonCount > 0) {
                context.getString(
                    R.string.widget_more_lessons,
                    content.remainingLessonCount + (content.todayLessons.size - configuration.visibleLessons.coerceAtMost(TODAY_ROWS.size)).coerceAtLeast(0),
                )
            } else {
                val hiddenRows = (content.todayLessons.size - configuration.visibleLessons.coerceAtMost(TODAY_ROWS.size)).coerceAtLeast(0)
                if (hiddenRows > 0) context.getString(R.string.widget_more_lessons, hiddenRows) else ""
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

    fun updateCurrent(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
        if (widgetIds.isEmpty()) return
        widgetIds.forEach { widgetId ->
            val configuration = WidgetConfigurationStore.read(context, KuroWidgetType.currentLesson, widgetId)
            val content = currentContent(context, configuration.showRoom)
            val lesson = content.nextLessons.firstOrNull()
            val views = RemoteViews(context.packageName, R.layout.widget_next_lesson)
            val colors = applyAppearance(context, manager, widgetId, views, configuration, CURRENT_ROWS)
            views.setViewVisibility(R.id.widget_row_2, View.GONE)
            views.setViewVisibility(R.id.widget_row_3, View.GONE)
            views.setTextViewText(R.id.widget_title, context.getString(R.string.widget_current_heading))
            views.setTextViewText(R.id.widget_date, content.dateLabel)
            views.setViewVisibility(R.id.widget_date, if (configuration.showDate) View.VISIBLE else View.GONE)
            views.setTextViewText(R.id.widget_updated, content.updatedLabel.orEmpty())
            views.setViewVisibility(
                R.id.widget_updated,
                if (content.updatedLabel == null || !configuration.showUpdatedAt) View.GONE else View.VISIBLE,
            )
            if (lesson != null) {
                bindRows(views, CURRENT_ROWS, listOf(lesson), configuration.copy(visibleLessons = 1), colors)
                views.setTextViewText(
                    R.id.widget_badge_1,
                    lesson.badge ?: context.getString(R.string.widget_current_up_next),
                )
                views.setViewVisibility(R.id.widget_badge_1, View.VISIBLE)
            } else {
                bindRows(views, CURRENT_ROWS, emptyList(), configuration, colors)
            }
            val empty = content.nextEmptyMessage
            views.setTextViewText(R.id.widget_empty, empty.orEmpty())
            views.setViewVisibility(
                R.id.widget_empty,
                if (lesson == null && empty != null) View.VISIBLE else View.GONE,
            )
            views.setOnClickPendingIntent(
                R.id.widget_root,
                openAppIntent(
                    context,
                    widgetId,
                    if (content.hasProvider) "/schedule?date=${lesson?.date ?: content.date}" else "/login",
                ),
            )
            manager.updateAppWidget(widgetId, views)
        }
    }

    fun updateSchoolDayEnd(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
        if (widgetIds.isEmpty()) return
        widgetIds.forEach { widgetId ->
            val configuration = WidgetConfigurationStore.read(context, KuroWidgetType.schoolDayEnd, widgetId)
            val content = currentContent(context, configuration.showRoom)
            val views = RemoteViews(context.packageName, R.layout.widget_school_day_end)
            val colors = applyAppearance(context, manager, widgetId, views, configuration, emptyList())
            views.setTextViewText(R.id.widget_title, context.getString(R.string.widget_school_end_heading))
            views.setTextViewText(R.id.widget_date, content.dateLabel)
            views.setViewVisibility(R.id.widget_date, if (configuration.showDate) View.VISIBLE else View.GONE)
            views.setTextViewText(R.id.widget_updated, content.updatedLabel.orEmpty())
            views.setViewVisibility(
                R.id.widget_updated,
                if (content.updatedLabel == null || !configuration.showUpdatedAt) View.GONE else View.VISIBLE,
            )
            views.setTextViewText(R.id.widget_end_time, content.schoolDayEndTime.orEmpty())
            views.setTextViewText(R.id.widget_end_subject, content.schoolDayEndSubject.orEmpty())
            views.setTextColor(R.id.widget_end_time, colors.text)
            views.setTextColor(R.id.widget_end_subject, colors.secondaryText)
            views.setTextViewTextSize(
                R.id.widget_end_time,
                android.util.TypedValue.COMPLEX_UNIT_SP,
                40f * configuration.textScalePercent / 100f,
            )
            views.setTextViewTextSize(
                R.id.widget_end_subject,
                android.util.TypedValue.COMPLEX_UNIT_SP,
                14f * configuration.textScalePercent / 100f,
            )
            val empty = content.schoolDayEndEmptyMessage
            views.setTextViewText(R.id.widget_empty, empty.orEmpty())
            views.setViewVisibility(
                R.id.widget_empty,
                if (content.schoolDayEndTime == null && empty != null) View.VISIBLE else View.GONE,
            )
            views.setViewVisibility(
                R.id.widget_end_time,
                if (content.schoolDayEndTime == null) View.GONE else View.VISIBLE,
            )
            views.setViewVisibility(
                R.id.widget_end_subject,
                if (content.schoolDayEndSubject == null) View.GONE else View.VISIBLE,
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

    fun updateWidget(context: Context, type: KuroWidgetType, widgetId: Int) {
        val manager = AppWidgetManager.getInstance(context)
        when (type) {
            KuroWidgetType.nextLesson -> updateNext(context, manager, intArrayOf(widgetId))
            KuroWidgetType.todaySchedule -> updateToday(context, manager, intArrayOf(widgetId))
            KuroWidgetType.currentLesson -> updateCurrent(context, manager, intArrayOf(widgetId))
            KuroWidgetType.schoolDayEnd -> updateSchoolDayEnd(context, manager, intArrayOf(widgetId))
        }
    }

    private fun currentContent(
        context: Context,
        showRoom: Boolean,
    ): ScheduleWidgetContent {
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
            showRoom = showRoom,
        )
    }

    private fun bindRows(
        views: RemoteViews,
        rows: List<WidgetRowViews>,
        items: List<WidgetLessonItem>,
        configuration: WidgetConfiguration,
        colors: WidgetColors,
    ) {
        val visibleCount = configuration.visibleLessons.coerceAtMost(rows.size)
        rows.forEachIndexed { index, row ->
            val item = items.getOrNull(index)?.takeIf { index < visibleCount }
            views.setViewVisibility(row.container, if (item == null) View.GONE else View.VISIBLE)
            if (item != null) {
                views.setTextViewText(row.title, item.title)
                views.setTextViewText(row.detail, item.detail)
                views.setTextViewText(row.badge, item.badge.orEmpty())
                views.setTextViewTextSize(
                    row.title,
                    android.util.TypedValue.COMPLEX_UNIT_SP,
                    row.titleSize * configuration.textScalePercent / 100f,
                )
                views.setTextViewTextSize(
                    row.detail,
                    android.util.TypedValue.COMPLEX_UNIT_SP,
                    row.detailSize * configuration.textScalePercent / 100f,
                )
                views.setTextViewTextSize(
                    row.badge,
                    android.util.TypedValue.COMPLEX_UNIT_SP,
                    row.badgeSize * configuration.textScalePercent / 100f,
                )
                views.setTextColor(row.title, colors.text)
                views.setTextColor(row.detail, colors.secondaryText)
                views.setTextColor(row.badge, colors.text)
                views.setViewVisibility(
                    row.badge,
                    if (item.badge == null) View.GONE else View.VISIBLE,
                )
            }
        }
    }

    private fun applyAppearance(
        context: Context,
        manager: AppWidgetManager,
        widgetId: Int,
        views: RemoteViews,
        configuration: WidgetConfiguration,
        rows: List<WidgetRowViews>,
    ): WidgetColors {
        val colors = resolveColors(context, configuration)
        val options = manager.getAppWidgetOptions(widgetId)
        val density = context.resources.displayMetrics.density
        val widthDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 240).coerceIn(120, 600)
        val heightDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 180).coerceIn(100, 600)
        val rawWidth = (widthDp * density).coerceAtLeast(1f)
        val rawHeight = (heightDp * density).coerceAtLeast(1f)
        val bitmapScale = (384f / maxOf(rawWidth, rawHeight)).coerceAtMost(1f)
        val bitmapWidth = (rawWidth * bitmapScale).roundToInt().coerceAtLeast(1)
        val bitmapHeight = (rawHeight * bitmapScale).roundToInt().coerceAtLeast(1)
        views.setImageViewBitmap(
            R.id.widget_background_image,
            backgroundBitmap(bitmapWidth, bitmapHeight, density * bitmapScale, configuration, colors),
        )
        val padding = (configuration.paddingDp * density).roundToInt()
        views.setViewPadding(R.id.widget_content, padding, padding, padding, padding)
        views.setTextColor(R.id.widget_title, colors.text)
        views.setTextColor(R.id.widget_date, colors.secondaryText)
        views.setTextColor(R.id.widget_updated, colors.secondaryText)
        views.setTextColor(R.id.widget_empty, colors.secondaryText)
        if (rows === TODAY_ROWS) views.setTextColor(R.id.widget_more, colors.secondaryText)
        val scale = configuration.textScalePercent / 100f
        views.setTextViewTextSize(
            R.id.widget_title,
            android.util.TypedValue.COMPLEX_UNIT_SP,
            (if (rows === NEXT_ROWS) 16f else 17f) * scale,
        )
        views.setTextViewTextSize(R.id.widget_date, android.util.TypedValue.COMPLEX_UNIT_SP, 12f * scale)
        views.setTextViewTextSize(R.id.widget_updated, android.util.TypedValue.COMPLEX_UNIT_SP, 10f * scale)
        views.setTextViewTextSize(R.id.widget_empty, android.util.TypedValue.COMPLEX_UNIT_SP, 14f * scale)
        if (rows === TODAY_ROWS) {
            views.setTextViewTextSize(R.id.widget_more, android.util.TypedValue.COMPLEX_UNIT_SP, 11f * scale)
        }
        return colors
    }

    private fun backgroundBitmap(
        width: Int,
        height: Int,
        density: Float,
        configuration: WidgetConfiguration,
        colors: WidgetColors,
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val radius = configuration.cornerRadiusDp * density
        val backgroundPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = ColorUtils.withOpacity(colors.background, configuration.backgroundOpacity)
            style = Paint.Style.FILL
        }
        canvas.drawRoundRect(RectF(0f, 0f, width.toFloat(), height.toFloat()), radius, radius, backgroundPaint)
        if (configuration.borderStyle == "outline") {
            val strokeWidth = density
            val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = ColorUtils.withOpacity(colors.border, configuration.backgroundOpacity)
                style = Paint.Style.STROKE
                this.strokeWidth = strokeWidth
            }
            val inset = strokeWidth / 2
            canvas.drawRoundRect(
                RectF(inset, inset, width - inset, height - inset),
                (radius - inset).coerceAtLeast(0f),
                (radius - inset).coerceAtLeast(0f),
                borderPaint,
            )
        }
        return bitmap
    }

    private fun resolveColors(context: Context, configuration: WidgetConfiguration): WidgetColors {
        if (!configuration.dynamicColors || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return WidgetColors(
                Color.parseColor(configuration.backgroundColor),
                Color.parseColor(configuration.textColor),
                Color.parseColor(configuration.secondaryTextColor),
                Color.parseColor(configuration.borderColor),
            )
        }
        val dark = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
            Configuration.UI_MODE_NIGHT_YES
        return WidgetColors(
            androidColor(context, if (dark) "system_neutral1_900" else "system_neutral1_50", configuration.backgroundColor),
            androidColor(context, if (dark) "system_neutral1_100" else "system_neutral1_900", configuration.textColor),
            androidColor(context, if (dark) "system_neutral2_200" else "system_neutral2_700", configuration.secondaryTextColor),
            androidColor(context, if (dark) "system_neutral2_700" else "system_neutral2_200", configuration.borderColor),
        )
    }

    private fun androidColor(context: Context, name: String, fallback: String): Int {
        val id = context.resources.getIdentifier(name, "color", "android")
        return if (id == 0) Color.parseColor(fallback) else context.getColor(id)
    }

    private object ColorUtils {
        fun withOpacity(color: Int, opacity: Int): Int =
            Color.argb(opacity * 255 / 100, Color.red(color), Color.green(color), Color.blue(color))
    }

    private data class WidgetColors(
        val background: Int,
        val text: Int,
        val secondaryText: Int,
        val border: Int,
    )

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
        val titleSize: Float = 14f,
        val detailSize: Float = 12f,
        val badgeSize: Float = 11f,
    )

    private val NEXT_ROWS = listOf(
        WidgetRowViews(R.id.widget_row_1, R.id.widget_subject_1, R.id.widget_detail_1, R.id.widget_badge_1),
        WidgetRowViews(R.id.widget_row_2, R.id.widget_subject_2, R.id.widget_detail_2, R.id.widget_badge_2),
        WidgetRowViews(R.id.widget_row_3, R.id.widget_subject_3, R.id.widget_detail_3, R.id.widget_badge_3),
    )

    private val CURRENT_ROWS = listOf(
        WidgetRowViews(R.id.widget_row_1, R.id.widget_subject_1, R.id.widget_detail_1, R.id.widget_badge_1),
    )

    private val TODAY_ROWS = listOf(
        WidgetRowViews(R.id.widget_row_1, R.id.widget_subject_1, R.id.widget_detail_1, R.id.widget_badge_1, 13f, 12f, 10f),
        WidgetRowViews(R.id.widget_row_2, R.id.widget_subject_2, R.id.widget_detail_2, R.id.widget_badge_2, 13f, 12f, 10f),
        WidgetRowViews(R.id.widget_row_3, R.id.widget_subject_3, R.id.widget_detail_3, R.id.widget_badge_3, 13f, 12f, 10f),
        WidgetRowViews(R.id.widget_row_4, R.id.widget_subject_4, R.id.widget_detail_4, R.id.widget_badge_4, 13f, 12f, 10f),
        WidgetRowViews(R.id.widget_row_5, R.id.widget_subject_5, R.id.widget_detail_5, R.id.widget_badge_5, 13f, 12f, 10f),
    )
}
