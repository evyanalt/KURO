package com.evyan.kuro.nativebridge

import com.evyan.kuro.KuroApplication
import com.evyan.kuro.androiddata.ZermeloResource
import com.evyan.kuro.core.SnapshotCodec
import com.evyan.kuro.widget.ScheduleWidgetUpdater
import com.evyan.kuro.widget.WidgetSchedulePreferences
import com.evyan.kuro.core.ProviderId
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import kotlinx.datetime.LocalDate
import org.json.JSONObject

@CapacitorPlugin(name = "ZermeloBridge")
class ZermeloBridgePlugin : Plugin() {
    private val kuro: KuroApplication
        get() = context.applicationContext as KuroApplication

    @PluginMethod
    fun getStatus(call: PluginCall) {
        kuro.applicationScope.launchAndResolve(call) {
            val credential = kuro.zermeloCredentials.read()
            status(credential?.portal, credential?.displayName, credential?.userType)
        }
    }

    @PluginMethod
    fun connect(call: PluginCall) {
        val portal = call.getString("portal")?.trim().orEmpty()
        val linkingCode = call.getString("linkingCode").orEmpty()
        kuro.applicationScope.launch {
            try {
                val profile = kuro.zermeloApi.connect(portal, linkingCode)
                kuro.snapshots.clearAccount(com.evyan.kuro.androiddata.ZermeloRepository.ACCOUNT_ID)
                WidgetSchedulePreferences.setActiveProvider(context, ProviderId.zermelo)
                ScheduleWidgetUpdater.updateAll(context)
                val response = status(profile.portal, profile.displayName, profile.userType)
                activity.runOnUiThread {
                    notifyListeners("connectionChanged", response)
                    call.resolve(response)
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                activity.runOnUiThread {
                    call.reject(error.message ?: "Zermelo could not be connected.")
                }
            }
        }
    }

    @PluginMethod
    fun getTimetableRange(call: PluginCall) {
        val range = parseRange(call) ?: return
        kuro.applicationScope.launchAndResolve(call) {
            resource(kuro.zermeloRepository.timetable(range.first, range.second))
        }
    }

    @PluginMethod
    fun refresh(call: PluginCall) {
        val range = parseRange(call) ?: return
        kuro.applicationScope.launchAndResolve(call) {
            val response = resource(kuro.zermeloRepository.refresh(range.first, range.second))
            ScheduleWidgetUpdater.updateAll(context)
            notifyListeners("dataUpdated", response)
            response
        }
    }

    @PluginMethod
    fun disconnect(call: PluginCall) {
        kuro.applicationScope.launchAndResolve(call) {
            kuro.zermeloRepository.disconnect()
            ScheduleWidgetUpdater.updateAll(context)
            val response = JSObject().put("connected", false).put("providerId", "zermelo")
            notifyListeners("connectionChanged", response)
            response
        }
    }

    private fun status(portal: String?, displayName: String?, userType: String?): JSObject =
        JSObject()
            .put("connected", portal != null)
            .put("portal", portal)
            .put("displayName", displayName)
            .put("userType", userType)
            .put("accountId", if (portal != null) "zermelo-account" else null)
            .put("providerId", "zermelo")

    private fun parseRange(call: PluginCall): Pair<LocalDate, LocalDate>? =
        try {
            val start = LocalDate.parse(call.getString("startDate") ?: error("Missing start date."))
            val end = LocalDate.parse(call.getString("endDate") ?: error("Missing end date."))
            require(end >= start && end.toEpochDays() - start.toEpochDays() <= 30)
            start to end
        } catch (_: Exception) {
            call.reject("Invalid timetable date range.")
            null
        }

    private fun resource(state: ZermeloResource): JSObject =
        JSObject()
            .put("snapshot", state.snapshot?.let { JSONObject(SnapshotCodec.encode(it)) })
            .put("freshness", when (state.freshness) {
                com.evyan.kuro.androiddata.DataFreshness.fresh -> "fresh"
                com.evyan.kuro.androiddata.DataFreshness.cached -> "cached"
                com.evyan.kuro.androiddata.DataFreshness.unavailable -> "unavailable"
            })
            .put("error", state.error)
            .put("lastSuccessfulUpdate", state.lastSuccessfulUpdate)

    private fun CoroutineScope.launchAndResolve(
        call: PluginCall,
        operation: suspend () -> JSObject,
    ) {
        launch {
            try {
                val result = operation()
                activity.runOnUiThread { call.resolve(result) }
            } catch (error: CancellationException) {
                throw error
            } catch (_: Exception) {
                activity.runOnUiThread { call.reject("Native Zermelo request failed.") }
            }
        }
    }
}
