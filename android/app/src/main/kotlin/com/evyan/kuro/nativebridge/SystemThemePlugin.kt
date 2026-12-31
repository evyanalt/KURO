package com.evyan.kuro.nativebridge

import android.os.Build
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.ui.graphics.toArgb
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "SystemTheme")
class SystemThemePlugin : Plugin() {
    @PluginMethod
    fun getColorSchemes(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            call.resolve(JSObject().put("available", false))
            return
        }

        call.resolve(
            JSObject()
                .put("available", true)
                .put(
                    "palettes",
                    JSObject()
                        .put("light", colorRoles(dynamicLightColorScheme(context)))
                        .put("dark", colorRoles(dynamicDarkColorScheme(context))),
                ),
        )
    }

    private fun colorRoles(scheme: ColorScheme): JSObject {
        val colors = mapOf(
            "primary" to scheme.primary,
            "on-primary" to scheme.onPrimary,
            "primary-container" to scheme.primaryContainer,
            "on-primary-container" to scheme.onPrimaryContainer,
            "secondary" to scheme.secondary,
            "on-secondary" to scheme.onSecondary,
            "secondary-container" to scheme.secondaryContainer,
            "on-secondary-container" to scheme.onSecondaryContainer,
            "tertiary" to scheme.tertiary,
            "on-tertiary" to scheme.onTertiary,
            "tertiary-container" to scheme.tertiaryContainer,
            "on-tertiary-container" to scheme.onTertiaryContainer,
            "surface" to scheme.surface,
            "surface-container-lowest" to scheme.surfaceContainerLowest,
            "surface-container-low" to scheme.surfaceContainerLow,
            "surface-container" to scheme.surfaceContainer,
            "surface-container-high" to scheme.surfaceContainerHigh,
            "surface-container-highest" to scheme.surfaceContainerHighest,
            "on-surface" to scheme.onSurface,
            "on-surface-variant" to scheme.onSurfaceVariant,
            "outline" to scheme.outline,
            "outline-variant" to scheme.outlineVariant,
            "error" to scheme.error,
            "on-error" to scheme.onError,
            "error-container" to scheme.errorContainer,
            "on-error-container" to scheme.onErrorContainer,
        )
        return JSObject().apply {
            colors.forEach { (role, color) ->
                put(role, "#%06X".format(0xFFFFFF and color.toArgb()))
            }
        }
    }
}
