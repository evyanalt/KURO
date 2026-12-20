package com.evyan.kuro.widget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class WidgetConfigurationTest {
    @Test
    fun configurationCodecRoundTripsAndValidatesValues() {
        val configuration = WidgetConfiguration(
            backgroundColor = "#123456",
            visibleLessons = 4,
            dynamicColors = true,
        )

        assertEquals(configuration, WidgetConfigurationCodec.decode(WidgetConfigurationCodec.encode(configuration)))
        assertThrows(IllegalArgumentException::class.java) {
            WidgetConfigurationCodec.encode(configuration.copy(backgroundOpacity = 0))
        }
        assertThrows(IllegalArgumentException::class.java) {
            WidgetConfigurationCodec.decode("""{"schemaVersion":2}""")
        }
    }

    @Test
    fun widgetDefaultsRespectTheSupportedRowCounts() {
        assertEquals(3, WidgetConfiguration.defaults(KuroWidgetType.nextLesson).visibleLessons)
        assertEquals(5, WidgetConfiguration.defaults(KuroWidgetType.todaySchedule).visibleLessons)
        assertEquals(1, WidgetConfiguration.defaults(KuroWidgetType.currentLesson).visibleLessons)
        assertEquals(1, WidgetConfiguration.defaults(KuroWidgetType.schoolDayEnd).visibleLessons)
    }
}
