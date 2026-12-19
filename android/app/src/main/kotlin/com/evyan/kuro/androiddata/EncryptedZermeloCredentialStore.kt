package com.evyan.kuro.androiddata

import android.content.Context
import com.evyan.kuro.core.SnapshotCodec
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable

@Serializable
data class StoredZermeloCredential(
    val portal: String,
    val accessToken: String,
    val accountId: String = "zermelo-account",
    val userType: String,
    val displayName: String? = null,
)

class EncryptedZermeloCredentialStore(context: Context) {
    private val encrypted = EncryptedPreferences(
        context,
        fileName = "kuro_provider_credentials",
        keyAlias = "kuro.zermelo.access",
    )

    fun read(): StoredZermeloCredential? =
        encrypted.read("zermelo")?.let {
            try {
                SnapshotCodec.json.decodeFromString<StoredZermeloCredential>(it)
            } catch (error: SerializationException) {
                throw IllegalStateException(
                    "Stored Zermelo credentials are invalid; reconnect the account.",
                    error,
                )
            }
        }

    fun save(credential: StoredZermeloCredential) {
        encrypted.write("zermelo", SnapshotCodec.json.encodeToString(credential))
    }

    fun clear() {
        encrypted.remove("zermelo")
    }
}
