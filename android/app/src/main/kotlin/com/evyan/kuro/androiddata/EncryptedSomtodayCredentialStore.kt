package com.evyan.kuro.androiddata

import android.content.Context
import com.evyan.kuro.core.SnapshotCodec
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable

@Serializable
data class StoredSomtodayCredential(
    val accountId: String,
    val tenantUuid: String,
    val schoolName: String,
    val refreshToken: String,
    val apiBaseUrl: String,
)

class EncryptedSomtodayCredentialStore(context: Context) {
    private val encrypted = EncryptedPreferences(
        context,
        fileName = "kuro_provider_credentials",
        keyAlias = "kuro.somtoday.refresh",
    )

    fun read(accountId: String? = null): StoredSomtodayCredential? {
        val stored = encrypted.read("somtoday")?.let {
            try {
                SnapshotCodec.json.decodeFromString<StoredSomtodayCredential>(it)
            } catch (error: SerializationException) {
                throw IllegalStateException(
                    "Stored Somtoday credentials are invalid; reconnect the account.",
                    error,
                )
            }
        } ?: return null
        return if (accountId == null || stored.accountId == accountId) stored else null
    }

    fun save(credential: StoredSomtodayCredential) {
        encrypted.write("somtoday", SnapshotCodec.json.encodeToString(credential))
    }

    fun clear() {
        encrypted.remove("somtoday")
    }
}
