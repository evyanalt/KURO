package com.evyan.kuro.androiddata

import android.util.Log
import com.evyan.kuro.core.SnapshotCodec
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.WearableListenerService
import com.evyan.kuro.somtoday.validateApiBase
import kotlinx.serialization.SerializationException
import kotlinx.serialization.decodeFromString

class WearCredentialListenerService : WearableListenerService() {
    override fun onMessageReceived(messageEvent: MessageEvent) {
        if (messageEvent.path != CREDENTIAL_UPDATED_PATH) return
        decodeAndSave(messageEvent.data.decodeToString())
    }

    private fun decodeAndSave(payload: String) {
        val store = EncryptedSomtodayCredentialStore(this)
        val current = store.read() ?: return
        val updated = try {
            SnapshotCodec.json.decodeFromString<StoredSomtodayCredential>(payload)
        } catch (error: SerializationException) {
            Log.w(TAG, "Rejected an invalid credential update from Wear OS.")
            return
        }
        if (updated.accountId != current.accountId || updated.tenantUuid != current.tenantUuid) {
            Log.w(TAG, "Rejected a credential update for a different Somtoday account.")
            return
        }
        try {
            require(updated.refreshToken.isNotBlank())
            val validated = updated.copy(apiBaseUrl = validateApiBase(updated.apiBaseUrl))
            store.save(validated)
            Log.i(TAG, "Accepted a Somtoday credential update from Wear OS.")
        } catch (error: IllegalArgumentException) {
            Log.w(TAG, "Rejected an invalid credential update from Wear OS.")
        }
    }

    companion object {
        private const val TAG = "KURO-Wear"
        private const val CREDENTIAL_UPDATED_PATH = "/kuro/somtoday/credential-updated"
    }
}
