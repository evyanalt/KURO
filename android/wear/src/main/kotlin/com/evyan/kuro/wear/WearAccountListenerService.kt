package com.evyan.kuro.wear

import android.util.Log
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.WearableListenerService
import kotlinx.serialization.SerializationException
import kotlinx.serialization.decodeFromString
import com.evyan.kuro.core.SnapshotCodec

class WearAccountListenerService : WearableListenerService() {
    override fun onMessageReceived(messageEvent: MessageEvent) {
        when (messageEvent.path) {
            WearMessagePaths.ACCOUNT -> saveAccount(
                messageEvent.data.decodeToString(),
                WearAccountStore(this),
            )
            WearMessagePaths.DISCONNECT -> {
                WearAccountStore(this).clearAccount()
                WearTilesUpdater.requestAll(this)
                Log.i(TAG, "Somtoday account removed from watch.")
            }
            WearMessagePaths.THEME -> {
                WearThemeStore(this).save(messageEvent.data.decodeToString())
                WearTilesUpdater.requestAll(this)
            }
        }
    }

    private fun saveAccount(payload: String, store: WearAccountStore) {
        try {
            val credential = SnapshotCodec.json
                .decodeFromString<WearSomtodayCredential>(payload)
                .validate()
            store.saveCredential(credential)
            WearTilesUpdater.requestAll(this)
            Log.i(TAG, "Somtoday account received from KURO phone app.")
        } catch (error: SerializationException) {
            Log.w(TAG, "Rejected an invalid Somtoday account handoff.")
        } catch (error: IllegalArgumentException) {
            Log.w(TAG, "Rejected an invalid Somtoday account handoff.")
        }
    }

    companion object {
        private const val TAG = "KURO-Wear"
    }
}

object WearMessagePaths {
    const val ACCOUNT = "/kuro/somtoday/account"
    const val DISCONNECT = "/kuro/somtoday/disconnect"
    const val CREDENTIAL_UPDATED = "/kuro/somtoday/credential-updated"
    const val THEME = "/kuro/theme"
}
