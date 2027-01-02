package com.evyan.kuro.wear

import android.content.Context
import android.graphics.Color
import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.material.Text
import androidx.wear.protolayout.material.Typography
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.ScheduleDay
import com.evyan.kuro.core.TimetableSnapshot
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.datetime.Clock
import kotlinx.datetime.TimeZone
import kotlinx.datetime.todayIn

class NextLessonTileService : ScheduleTileService() {
    override fun tileContent(
        snapshot: TimetableSnapshot?,
        lessons: List<Pair<ScheduleDay, Lesson>>,
        today: kotlinx.datetime.LocalDate,
        now: kotlinx.datetime.Instant,
    ): List<TileLine> = nextLessonTileLines(snapshot, lessons, today, now)
}

class TimetableTileService : ScheduleTileService() {
    override fun tileContent(
        snapshot: TimetableSnapshot?,
        lessons: List<Pair<ScheduleDay, Lesson>>,
        today: kotlinx.datetime.LocalDate,
        now: kotlinx.datetime.Instant,
    ): List<TileLine> = timetableTileLines(snapshot, lessons, today, now)
}

abstract class ScheduleTileService : TileService() {
    protected abstract fun tileContent(
        snapshot: TimetableSnapshot?,
        lessons: List<Pair<ScheduleDay, Lesson>>,
        today: kotlinx.datetime.LocalDate,
        now: kotlinx.datetime.Instant,
    ): List<TileLine>

    final override fun onTileRequest(
        requestParams: RequestBuilders.TileRequest,
    ): ListenableFuture<TileBuilders.Tile> {
        val now = Clock.System.now()
        val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
        val snapshot = WearAccountStore(this).timetable()
        val upcomingDays = snapshot?.days?.filter { it.date >= today }.orEmpty()
        val limit = if (this is TimetableTileService) TIMETABLE_TILE_LESSON_LIMIT else 1
        val lessons = findUpcomingLessons(upcomingDays, now, limit)
        val themeStore = WearThemeStore(this)
        val colors = TileColors.from(themeStore.selectedOption().colors(themeStore.read()))
        val root = buildTileLayout(this, tileContent(snapshot, lessons, today, now), colors)
        val layout = LayoutElementBuilders.Layout.Builder()
            .setRoot(root)
            .build()
        val timeline = TimelineBuilders.Timeline.Builder()
            .addTimelineEntry(
                TimelineBuilders.TimelineEntry.Builder()
                    .setLayout(layout)
                    .build(),
            )
            .build()
        return immediateFuture(
            TileBuilders.Tile.Builder()
                .setResourcesVersion(RESOURCE_VERSION)
                .setTileTimeline(timeline)
                .setFreshnessIntervalMillis(TILE_REFRESH_INTERVAL_MILLIS)
                .build(),
        )
    }

    final override fun onTileResourcesRequest(
        requestParams: RequestBuilders.ResourcesRequest,
    ): ListenableFuture<ResourceBuilders.Resources> =
        immediateFuture(
            ResourceBuilders.Resources.Builder()
                .setVersion(RESOURCE_VERSION)
                .build(),
        )

    companion object {
        private const val TIMETABLE_TILE_LESSON_LIMIT = 3
        private const val TILE_REFRESH_INTERVAL_MILLIS = 15 * 60 * 1000L
        private const val RESOURCE_VERSION = "1"
    }

}

private fun <T> immediateFuture(value: T): ListenableFuture<T> =
    CallbackToFutureAdapter.getFuture { completer ->
        completer.set(value)
        "KURO tile response"
    }

data class TileLine(
    val text: String,
    val style: TileTextStyle,
)

enum class TileTextStyle {
    label,
    location,
    title,
    body,
}

private data class TileColors(
    val primary: Int,
    val onPrimary: Int,
) {
    companion object {
        fun from(colors: WearThemeColors?): TileColors = TileColors(
            primary = colors?.primary?.let(Color::parseColor) ?: DEFAULT_PRIMARY,
            onPrimary = colors?.onPrimary?.let(Color::parseColor) ?: DEFAULT_ON_PRIMARY,
        )
    }
}

private fun buildTileLayout(
    context: Context,
    lines: List<TileLine>,
    colors: TileColors,
): LayoutElementBuilders.LayoutElement {
    val column = LayoutElementBuilders.Column.Builder()
        .setWidth(expand())
        .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
    lines.forEachIndexed { index, line ->
        if (index > 0) {
            column.addContent(
                LayoutElementBuilders.Spacer.Builder()
                    .setHeight(dp(if (line.style == TileTextStyle.location) 4f else 2f))
                    .build(),
            )
        }
        column.addContent(context.tileText(line, colors))
    }

    val clickAction = ActionBuilders.LaunchAction.Builder()
        .setAndroidActivity(
            ActionBuilders.AndroidActivity.Builder()
                .setPackageName(context.packageName)
                .setClassName("${context.packageName}.wear.MainActivity")
                .build(),
        )
        .build()
    val rootModifiers = ModifiersBuilders.Modifiers.Builder()
        .setBackground(
            ModifiersBuilders.Background.Builder()
                .setColor(argb(SURFACE))
                .setCorner(ModifiersBuilders.Corner.Builder().setRadius(dp(20f)).build())
                .build(),
        )
        .setPadding(ModifiersBuilders.Padding.Builder().setAll(dp(12f)).build())
        .setClickable(
            ModifiersBuilders.Clickable.Builder()
                .setId("kuro-open-schedule")
                .setOnClick(clickAction)
                .build(),
        )
        .build()
    return LayoutElementBuilders.Box.Builder()
        .setWidth(expand())
        .setHeight(expand())
        .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
        .setVerticalAlignment(LayoutElementBuilders.VERTICAL_ALIGN_CENTER)
        .setModifiers(rootModifiers)
        .addContent(column.build())
        .build()
}

private fun Context.tileText(
    line: TileLine,
    colors: TileColors,
): LayoutElementBuilders.LayoutElement {
    val (typography, color) = when (line.style) {
        TileTextStyle.label -> Typography.TYPOGRAPHY_CAPTION2 to colors.primary
        TileTextStyle.location -> Typography.TYPOGRAPHY_TITLE2 to colors.onPrimary
        TileTextStyle.title -> Typography.TYPOGRAPHY_BODY1 to TEXT_PRIMARY
        TileTextStyle.body -> Typography.TYPOGRAPHY_CAPTION1 to TEXT_SECONDARY
    }
    val text = Text.Builder(this, line.text)
        .setTypography(typography)
        .setColor(argb(color))
        .setMaxLines(1)
    if (line.style == TileTextStyle.location) {
        text.setModifiers(
            ModifiersBuilders.Modifiers.Builder()
                .setBackground(
                    ModifiersBuilders.Background.Builder()
                        .setColor(argb(colors.primary))
                        .setCorner(ModifiersBuilders.Corner.Builder().setRadius(dp(10f)).build())
                        .build(),
                )
                .setPadding(
                    ModifiersBuilders.Padding.Builder()
                        .setStart(dp(10f))
                        .setEnd(dp(10f))
                        .setTop(dp(4f))
                        .setBottom(dp(4f))
                        .build(),
                )
                .build(),
        )
    }
    return text.build()
}

object WearTilesUpdater {
    fun requestAll(context: Context) {
        val updater = TileService.getUpdater(context)
        updater.requestUpdate(NextLessonTileService::class.java)
        updater.requestUpdate(TimetableTileService::class.java)
    }
}

private fun String.clockLabel(): String = take(5).trimEnd(':')

private const val SURFACE = 0xFF24212B.toInt()
private const val TEXT_PRIMARY = 0xFFF4EFF8.toInt()
private const val TEXT_SECONDARY = 0xFFC8C1D1.toInt()
private const val DEFAULT_PRIMARY = 0xFFD7C3FF.toInt()
private const val DEFAULT_ON_PRIMARY = 0xFF271442.toInt()
