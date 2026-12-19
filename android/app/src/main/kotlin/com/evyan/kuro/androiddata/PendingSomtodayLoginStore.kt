package com.evyan.kuro.androiddata

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class PendingSomtodayLogin(
    val state: String,
    val tenantUuid: String,
    val schoolName: String,
    val createdAt: Long,
    val redirectUri: String,
)

class PendingSomtodayLoginStore(context: Context) {
    private val encrypted = EncryptedPreferences(
        context,
        fileName = "kuro_pending_login",
        keyAlias = "kuro.somtoday.pending-login",
    )
    private val json = Json { ignoreUnknownKeys = true }

    fun write(attempt: PendingSomtodayLogin) {
        encrypted.write("attempt", json.encodeToString(attempt))
    }

    fun consume(now: Long = System.currentTimeMillis()): PendingSomtodayLogin? {
        val raw = encrypted.read("attempt")
        encrypted.remove("attempt")
        val attempt = raw?.let { runCatching { json.decodeFromString<PendingSomtodayLogin>(it) }.getOrNull() }
            ?: return null
        if (now - attempt.createdAt !in 0..(5 * 60 * 1000)) return null
        return attempt
    }

    fun clear() {
        encrypted.remove("attempt")
    }
}
