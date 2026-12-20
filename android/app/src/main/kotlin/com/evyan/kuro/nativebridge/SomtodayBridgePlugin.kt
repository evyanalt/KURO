package com.evyan.kuro.nativebridge

import android.graphics.Color
import androidx.core.view.WindowCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.evyan.kuro.KuroApplication
import com.evyan.kuro.MainActivity
import com.evyan.kuro.androiddata.DataFreshness
import com.evyan.kuro.androiddata.RefreshResult
import com.evyan.kuro.androiddata.ResourceState
import com.evyan.kuro.core.HomeworkSnapshot
import com.evyan.kuro.core.SnapshotCodec
import com.evyan.kuro.core.TimetableSnapshot
import com.evyan.kuro.core.ProviderId
import com.evyan.kuro.widget.ScheduleWidgetUpdater
import com.evyan.kuro.widget.WidgetSchedulePreferences
import kotlinx.datetime.LocalDate
import kotlinx.datetime.Instant
import kotlinx.serialization.SerializationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import org.json.JSONObject

@CapacitorPlugin(name = "SomtodayBridge")
class SomtodayBridgePlugin : Plugin() {
    private val kuro: KuroApplication
        get() = context.applicationContext as KuroApplication

    @PluginMethod
    fun getStatus(call: PluginCall) {
        kuro.applicationScope.launchAndResolve(call) {
            val credential = kuro.credentials.read()
            JSObject()
                .put("connected", credential != null)
                .put("schoolName", credential?.schoolName)
                .put("providerId", "somtoday")
        }
    }

    @PluginMethod
    fun getPendingLoginError(call: PluginCall) {
        val error = activity.intent.getStringExtra(MainActivity.EXTRA_LOGIN_ERROR)
        activity.intent.removeExtra(MainActivity.EXTRA_LOGIN_ERROR)
        call.resolve(JSObject().put("message", error))
    }

    @PluginMethod
    fun consumeWidgetRoute(call: PluginCall) {
        val route = activity.intent.getStringExtra(MainActivity.EXTRA_WIDGET_ROUTE)
        activity.intent.removeExtra(MainActivity.EXTRA_WIDGET_ROUTE)
        call.resolve(JSObject().put("route", route))
    }

    @PluginMethod
    fun startConnect(call: PluginCall) {
        val tenantUuid = call.getString("tenantUuid")?.trim().orEmpty()
        val schoolName = call.getString("schoolName")?.trim().orEmpty()
        if (!tenantUuid.matches(Regex("(?i)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"))) {
            call.reject("Enter a valid Somtoday school UUID.")
            return
        }
        if (schoolName.length > 120) {
            call.reject("School name is too long.")
            return
        }
        try {
            kuro.auth.startAuthorization(
                activity = activity,
                tenantUuid = tenantUuid,
                schoolName = schoolName.ifBlank { "Somtoday" },
            )
            call.resolve(JSObject().put("started", true))
        } catch (_: Exception) {
            call.reject("Unable to start Somtoday sign-in.")
        }
    }

    @PluginMethod
    fun getTimetableRange(call: PluginCall) {
        val range = parseRange(call) ?: return
        kuro.applicationScope.launchAndResolve(call) {
            val credential = kuro.credentials.read()
                ?: return@launchAndResolve unavailable("Somtoday is not connected.")
            var result = kuro.repository.cachedTimetable(credential.accountId)
            if (result.data?.covers(range.first, range.second) != true) {
                val refresh = kuro.repository.refresh(credential.accountId, range.first, range.second)
                result = refresh.timetable
            }
            timetableResult(result, range.first, range.second)
        }
    }

    @PluginMethod
    fun getHomeworkRange(call: PluginCall) {
        val range = parseRange(call) ?: return
        kuro.applicationScope.launchAndResolve(call) {
            val credential = kuro.credentials.read()
                ?: return@launchAndResolve unavailable("Somtoday is not connected.")
            var result = kuro.repository.cachedHomework(credential.accountId)
            if (result.data?.covers(range.first, range.second) != true) {
                val refresh = kuro.repository.refresh(credential.accountId, range.first, range.second)
                result = refresh.homework
            }
            homeworkResult(result, range.first, range.second)
        }
    }

    @PluginMethod
    fun refresh(call: PluginCall) {
        val range = parseRange(call) ?: return
        kuro.applicationScope.launchAndResolve(call) {
            val credential = kuro.credentials.read()
                ?: return@launchAndResolve unavailable("Somtoday is not connected.")
            val result = kuro.repository.refresh(credential.accountId, range.first, range.second)
            val response = refreshResult(result, range.first, range.second)
            ScheduleWidgetUpdater.updateAll(context)
            notifyListeners("dataUpdated", response)
            response
        }
    }

    @PluginMethod
    fun disconnect(call: PluginCall) {
        kuro.applicationScope.launchAndResolve(call) {
            val accountId = kuro.credentials.read()?.accountId
            if (accountId != null) kuro.repository.disconnect(accountId)
            kuro.auth.logout()
            ScheduleWidgetUpdater.updateAll(context)
            notifyListeners("connectionChanged", JSObject().put("connected", false))
            JSObject().put("connected", false)
        }
    }

    @PluginMethod
    fun setActiveProvider(call: PluginCall) {
        val providerId = call.getString("providerId")
            ?.let { value -> ProviderId.entries.firstOrNull { it.name == value } }
        if (providerId == null) {
            call.reject("Invalid schedule provider.")
            return
        }
        kuro.applicationScope.launchAndResolve(call) {
            WidgetSchedulePreferences.setActiveProvider(context, providerId)
            ScheduleWidgetUpdater.updateAll(context)
            JSObject().put("providerId", providerId.name)
        }
    }

    @PluginMethod
    fun setSystemBars(call: PluginCall) {
        val colorValue = call.getString("color")
        if (colorValue == null || !colorValue.matches(Regex("#[0-9a-fA-F]{6}"))) {
            call.reject("Invalid system bar color.")
            return
        }
        val color = Color.parseColor(colorValue)
        val light = Color.luminance(color) > 0.5f
        activity.runOnUiThread {
            activity.window.statusBarColor = color
            activity.window.navigationBarColor = color
            WindowCompat.getInsetsController(activity.window, activity.window.decorView).apply {
                isAppearanceLightStatusBars = light
                isAppearanceLightNavigationBars = light
            }
            call.resolve()
        }
    }

    private fun parseRange(call: PluginCall): Pair<LocalDate, LocalDate>? {
        return try {
            val start = LocalDate.parse(call.getString("startDate") ?: error("Missing start date."))
            val end = LocalDate.parse(call.getString("endDate") ?: error("Missing end date."))
            require(end >= start) { "Invalid date range." }
            require(end.toEpochDays() - start.toEpochDays() <= 30) { "Date range is too large." }
            start to end
        } catch (_: Exception) {
            call.reject("Invalid timetable date range.")
            null
        }
    }

    private fun timetableResult(
        state: ResourceState<TimetableSnapshot>,
        startDate: LocalDate,
        endDate: LocalDate,
    ): JSObject {
        val snapshot = state.data?.takeIf { it.covers(startDate, endDate) }
        return JSObject()
            .put("snapshot", snapshot?.let { JSONObject(SnapshotCodec.encode(it)) })
            .put("freshness", freshness(state.data?.fetchedAt, state.freshness, state.error))
            .put("error", state.error)
            .put("lastSuccessfulUpdate", state.data?.fetchedAt?.toString())
    }

    private fun homeworkResult(
        state: ResourceState<HomeworkSnapshot>,
        startDate: LocalDate,
        endDate: LocalDate,
    ): JSObject {
        val snapshot = state.data?.takeIf { it.covers(startDate, endDate) }
        return JSObject()
            .put("snapshot", snapshot?.let { JSONObject(SnapshotCodec.encode(it)) })
            .put("freshness", freshness(state.data?.fetchedAt, state.freshness, state.error))
            .put("error", state.error)
            .put("lastSuccessfulUpdate", state.data?.fetchedAt?.toString())
    }

    private fun refreshResult(
        result: RefreshResult,
        startDate: LocalDate,
        endDate: LocalDate,
    ): JSObject = JSObject()
        .put("timetable", timetableResult(result.timetable, startDate, endDate))
        .put("homework", homeworkResult(result.homework, startDate, endDate))

    private fun freshness(
        fetchedAt: Instant?,
        fallback: DataFreshness,
        error: String?,
    ): String {
        if (fallback == DataFreshness.unavailable) return DataFreshness.unavailable.name
        if (error != null) return DataFreshness.cached.name
        if (fetchedAt == null) return DataFreshness.cached.name
        return if (System.currentTimeMillis() - fetchedAt.toEpochMilliseconds() < 5 * 60 * 1000) {
            DataFreshness.fresh.name
        } else {
            DataFreshness.cached.name
        }
    }

    private fun unavailable(message: String): JSObject =
        JSObject().put("snapshot", null).put("freshness", "unavailable").put("error", message)

    private fun CoroutineScope.launchAndResolve(
        call: PluginCall,
        operation: suspend () -> JSObject,
    ) {
        launch {
            try {
                val result = operation()
                activity.runOnUiThread {
                    call.resolve(result)
                }
            } catch (error: kotlinx.coroutines.CancellationException) {
                throw error
            } catch (error: Exception) {
                activity.runOnUiThread {
                    call.reject(safeError(error))
                }
            }
        }
    }

    private fun safeError(error: Exception): String = when (error) {
        is SerializationException -> "Saved KURO data could not be decoded."
        is IllegalArgumentException -> error.message ?: "Invalid native request."
        else -> "Native Somtoday request failed."
    }

    private fun TimetableSnapshot.covers(startDate: LocalDate, endDate: LocalDate): Boolean =
        startDate >= this.startDate && endDate <= this.endDate

    private fun HomeworkSnapshot.covers(startDate: LocalDate, endDate: LocalDate): Boolean =
        startDate >= this.startDate && endDate <= this.endDate
}
