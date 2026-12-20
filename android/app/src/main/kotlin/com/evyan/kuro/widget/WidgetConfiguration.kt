package com.evyan.kuro.widget

import android.content.Context
import android.util.Log
import com.evyan.kuro.core.SnapshotCodec
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable

enum class KuroWidgetType(val wireName: String) {
    nextLesson("nextLesson"),
    todaySchedule("todaySchedule"),
    currentLesson("currentLesson"),
    schoolDayEnd("schoolDayEnd"),
    ;

    companion object {
        fun fromWireName(value: String): KuroWidgetType? =
            entries.firstOrNull { it.wireName == value }
    }
}

@Serializable
data class WidgetConfiguration(
    val schemaVersion: Int = 1,
    val backgroundColor: String = "#F8F5FF",
    val textColor: String = "#1D1B20",
    val secondaryTextColor: String = "#49454F",
    val borderColor: String = "#E7E0EC",
    val backgroundOpacity: Int = 100,
    val cornerRadiusDp: Int = 24,
    val paddingDp: Int = 16,
    val textScalePercent: Int = 100,
    val visibleLessons: Int = 3,
    val showDate: Boolean = true,
    val showUpdatedAt: Boolean = true,
    val showRoom: Boolean = true,
    val dynamicColors: Boolean = false,
    val borderStyle: String = "outline",
) {
    fun validated(): WidgetConfiguration {
        require(schemaVersion == SCHEMA_VERSION) { "Unsupported widget configuration version." }
        require(COLOR_PATTERN.matches(backgroundColor)) { "Invalid widget background color." }
        require(COLOR_PATTERN.matches(textColor)) { "Invalid widget text color." }
        require(COLOR_PATTERN.matches(secondaryTextColor)) { "Invalid widget secondary text color." }
        require(COLOR_PATTERN.matches(borderColor)) { "Invalid widget border color." }
        require(backgroundOpacity in 20..100) { "Widget background opacity must be between 20 and 100." }
        require(cornerRadiusDp in setOf(0, 8, 16, 24, 32)) { "Unsupported widget corner radius." }
        require(paddingDp in 8..24) { "Widget padding must be between 8 and 24 dp." }
        require(textScalePercent in 85..120) { "Widget text scale must be between 85 and 120 percent." }
        require(visibleLessons in 1..5) { "Visible lessons must be between one and five." }
        require(borderStyle == "outline" || borderStyle == "none") { "Unsupported widget border style." }
        return this
    }

    companion object {
        const val SCHEMA_VERSION = 1
        private val COLOR_PATTERN = Regex("#[0-9a-fA-F]{6}")

        fun defaults(type: KuroWidgetType): WidgetConfiguration =
            WidgetConfiguration(
                visibleLessons = when (type) {
                    KuroWidgetType.todaySchedule -> 5
                    KuroWidgetType.currentLesson, KuroWidgetType.schoolDayEnd -> 1
                    KuroWidgetType.nextLesson -> 3
                },
            )
    }
}

object WidgetConfigurationCodec {
    fun encode(configuration: WidgetConfiguration): String =
        SnapshotCodec.json.encodeToString(configuration.validated())

    fun decode(value: String): WidgetConfiguration =
        try {
            SnapshotCodec.json.decodeFromString<WidgetConfiguration>(value).validated()
        } catch (error: SerializationException) {
            throw IllegalArgumentException("Invalid widget configuration JSON.", error)
        }
}

object WidgetConfigurationStore {
    private const val PREFERENCES = "kuro_widget_configurations"

    fun read(
        context: Context,
        type: KuroWidgetType,
        widgetId: Int? = null,
    ): WidgetConfiguration {
        val preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
        val instanceKey = widgetId?.let { preferenceKey(type, it) }
        val key = instanceKey?.takeIf(preferences::contains) ?: defaultPreferenceKey(type)
        val value = preferences.getString(key, null) ?: return WidgetConfiguration.defaults(type)
        return try {
            WidgetConfigurationCodec.decode(value)
        } catch (error: IllegalArgumentException) {
            Log.e("KURO", "Discarding invalid ${type.wireName} widget configuration.", error)
            check(preferences.edit().remove(key).commit()) {
                "Unable to remove invalid widget configuration."
            }
            WidgetConfiguration.defaults(type)
        }
    }

    fun write(
        context: Context,
        type: KuroWidgetType,
        configuration: WidgetConfiguration,
        widgetId: Int? = null,
    ) {
        check(
            context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
                .edit()
                .putString(
                    widgetId?.let { preferenceKey(type, it) } ?: defaultPreferenceKey(type),
                    WidgetConfigurationCodec.encode(configuration),
                )
                .commit(),
        ) { "Unable to save widget configuration." }
    }

    fun delete(context: Context, type: KuroWidgetType, widgetId: Int) {
        check(
            context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
                .edit()
                .remove(preferenceKey(type, widgetId))
                .commit(),
        ) { "Unable to remove widget configuration." }
    }

    private fun defaultPreferenceKey(type: KuroWidgetType) = "configuration:${type.wireName}"
    private fun preferenceKey(type: KuroWidgetType, widgetId: Int) =
        "configuration:${type.wireName}:$widgetId"
}
