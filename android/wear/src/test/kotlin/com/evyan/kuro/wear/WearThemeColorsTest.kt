package com.evyan.kuro.wear

import org.junit.Assert.assertEquals
import org.junit.Test

class WearThemeColorsTest {
    @Test
    fun validateAcceptsThePhoneThemePalette() {
        val colors = WearThemeColors(
            primary = "#F6BEA2",
            onPrimary = "#442B1A",
            secondary = "#E5C1B2",
            tertiary = "#8FB79A",
        )

        assertEquals(colors, colors.validate())
    }

    @Test(expected = IllegalArgumentException::class)
    fun validateRejectsNonHexColors() {
        WearThemeColors(
            primary = "peach",
            onPrimary = "#442B1A",
            secondary = "#E5C1B2",
            tertiary = "#8FB79A",
        ).validate()
    }

    @Test
    fun phoneThemeOptionUsesTheLatestSyncedPalette() {
        val phoneColors = WearThemeColors(
            primary = "#F6BEA2",
            onPrimary = "#442B1A",
            secondary = "#E5C1B2",
            tertiary = "#8FB79A",
        )

        assertEquals(phoneColors, WearThemeOption.phone.colors(phoneColors))
    }

    @Test
    fun standaloneThemeOptionHasItsOwnPaletteWithoutPhoneColors() {
        val colors = WearThemeOption.ocean.colors(phoneColors = null)

        assertEquals("#90CAF9", colors.primary)
        assertEquals("#06213A", colors.onPrimary)
    }
}
