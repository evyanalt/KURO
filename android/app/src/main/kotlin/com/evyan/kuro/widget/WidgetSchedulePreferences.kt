package com.evyan.kuro.widget

import android.content.Context
import com.evyan.kuro.core.ProviderId

object WidgetSchedulePreferences {
    private const val PREFERENCES = "kuro_widget_settings"
    private const val ACTIVE_PROVIDER_KEY = "active_provider"

    fun activeProvider(context: Context): ProviderId =
        context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .getString(ACTIVE_PROVIDER_KEY, ProviderId.mock.name)
            ?.let { value -> ProviderId.entries.firstOrNull { it.name == value } }
            ?: ProviderId.mock

    fun resolveProvider(
        selectedProvider: ProviderId,
        somtodayConnected: Boolean,
        zermeloConnected: Boolean,
    ): ProviderId = when {
        selectedProvider == ProviderId.somtoday && somtodayConnected -> ProviderId.somtoday
        selectedProvider == ProviderId.zermelo && zermeloConnected -> ProviderId.zermelo
        somtodayConnected -> ProviderId.somtoday
        zermeloConnected -> ProviderId.zermelo
        else -> ProviderId.mock
    }

    fun setActiveProvider(context: Context, providerId: ProviderId) {
        check(
            context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
                .edit()
                .putString(ACTIVE_PROVIDER_KEY, providerId.name)
                .commit(),
        ) { "Unable to update the selected widget provider." }
    }
}
