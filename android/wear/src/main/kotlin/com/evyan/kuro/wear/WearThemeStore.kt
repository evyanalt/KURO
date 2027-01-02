package com.evyan.kuro.wear

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import com.evyan.kuro.core.SnapshotCodec
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString

@Serializable
data class WearThemeColors(
    val primary: String,
    val onPrimary: String,
    val secondary: String,
    val tertiary: String,
) {
    fun validate(): WearThemeColors {
        listOf(primary, onPrimary, secondary, tertiary).forEach {
            require(HEX_COLOR.matches(it))
        }
        return this
    }

    companion object {
        private val HEX_COLOR = Regex("#[0-9a-fA-F]{6}")
    }
}

class WearThemeStore(context: Context) {
    private val preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

    fun read(): WearThemeColors? {
        val payload = preferences.getString(PALETTE_KEY, null) ?: return null
        return try {
            SnapshotCodec.json.decodeFromString<WearThemeColors>(payload).validate()
        } catch (error: SerializationException) {
            clearInvalidPalette()
            Log.w(TAG, "Ignoring an invalid saved Wear OS color palette.")
            null
        } catch (error: IllegalArgumentException) {
            clearInvalidPalette()
            Log.w(TAG, "Ignoring an invalid saved Wear OS color palette.")
            null
        }
    }

    fun save(payload: String) {
        val colors = try {
            SnapshotCodec.json.decodeFromString<WearThemeColors>(payload).validate()
        } catch (error: SerializationException) {
            Log.w(TAG, "Rejected an invalid Wear OS color palette.")
            return
        } catch (error: IllegalArgumentException) {
            Log.w(TAG, "Rejected an invalid Wear OS color palette.")
            return
        }
        check(
            preferences.edit()
                .putString(PALETTE_KEY, SnapshotCodec.json.encodeToString(colors))
                .commit(),
        ) { "Unable to save the Wear OS color palette." }
        Log.i(TAG, "KURO colors received from phone.")
    }

    fun addListener(listener: SharedPreferences.OnSharedPreferenceChangeListener) {
        preferences.registerOnSharedPreferenceChangeListener(listener)
    }

    fun removeListener(listener: SharedPreferences.OnSharedPreferenceChangeListener) {
        preferences.unregisterOnSharedPreferenceChangeListener(listener)
    }

    private fun clearInvalidPalette() {
        check(preferences.edit().remove(PALETTE_KEY).commit()) {
            "Unable to remove the invalid Wear OS color palette."
        }
    }

    companion object {
        const val PALETTE_KEY = "palette"
        private const val PREFERENCES = "kuro_wear_theme"
        private const val TAG = "KURO-Wear"
    }
}
