package com.evyan.kuro.androiddata

import android.content.Context
import android.net.Uri
import android.util.Log
import org.json.JSONObject
import com.evyan.kuro.core.SnapshotCodec
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.serialization.encodeToString

object WearAccountSync {
    private const val TAG = "KURO-Wear"
    private const val ACCOUNT_PATH = "/kuro/somtoday/account"
    private const val DISCONNECT_PATH = "/kuro/somtoday/disconnect"
    private const val THEME_PATH = "/kuro/theme"
    private const val SYNC_PREFERENCES = "kuro_wear_sync"
    private const val LEGACY_DATA_ITEM_CLEARED = "legacy_account_data_item_cleared"
    private const val THEME_KEY = "theme_palette"

    fun publish(context: Context, credential: StoredSomtodayCredential) {
        val payload = SnapshotCodec.json.encodeToString(credential).toByteArray(Charsets.UTF_8)
        clearLegacyDataItem(context)
        send(context, ACCOUNT_PATH, payload)
    }

    fun publishTheme(
        context: Context,
        primary: String,
        onPrimary: String,
        secondary: String,
        tertiary: String,
    ) {
        val payload = JSONObject()
            .put("primary", primary)
            .put("onPrimary", onPrimary)
            .put("secondary", secondary)
            .put("tertiary", tertiary)
            .toString()
        check(
            context.getSharedPreferences(SYNC_PREFERENCES, Context.MODE_PRIVATE)
                .edit()
                .putString(THEME_KEY, payload)
                .commit(),
        ) { "Unable to save the Wear OS theme colors." }
        send(context, THEME_PATH, payload.toByteArray(Charsets.UTF_8), "Wear OS theme sync failed.")
    }

    fun publishSavedTheme(context: Context) {
        val payload = context.getSharedPreferences(SYNC_PREFERENCES, Context.MODE_PRIVATE)
            .getString(THEME_KEY, null)
            ?: return
        send(context, THEME_PATH, payload.toByteArray(Charsets.UTF_8), "Wear OS theme sync failed.")
    }

    fun disconnect(context: Context) {
        send(context, DISCONNECT_PATH, ByteArray(0))
        Wearable.getDataClient(context)
            .deleteDataItems(Uri.parse("wear://*/$ACCOUNT_PATH"))
            .addOnFailureListener {
                Log.w(TAG, "Wear OS account removal sync failed.")
            }
    }

    private fun clearLegacyDataItem(context: Context) {
        val preferences = context.getSharedPreferences(SYNC_PREFERENCES, Context.MODE_PRIVATE)
        if (preferences.getBoolean(LEGACY_DATA_ITEM_CLEARED, false)) return
        Wearable.getDataClient(context)
            .deleteDataItems(Uri.parse("wear://*/$ACCOUNT_PATH"))
            .addOnSuccessListener {
                preferences.edit().putBoolean(LEGACY_DATA_ITEM_CLEARED, true).apply()
            }
            .addOnFailureListener {
                Log.w(TAG, "Unable to remove the legacy Wear account data item.")
            }
    }

    private fun send(
        context: Context,
        path: String,
        payload: ByteArray,
        failureMessage: String = "Wear OS account handoff failed.",
    ) {
        Wearable.getNodeClient(context).connectedNodes
            .addOnSuccessListener { nodes ->
                if (nodes.isEmpty()) {
                    Log.i(TAG, "No connected Wear OS device; message delivery will retry when KURO opens.")
                }
                nodes.forEach { node ->
                    Wearable.getMessageClient(context)
                        .sendMessage(node.id, path, payload)
                        .addOnSuccessListener {
                            Log.i(TAG, "Wear OS message delivered.")
                        }
                        .addOnFailureListener {
                            Log.w(TAG, failureMessage)
                        }
                }
            }
            .addOnFailureListener {
                Log.w(TAG, "Wear OS device discovery failed.")
            }
    }
}
