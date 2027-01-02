package com.evyan.kuro.wear

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.evyan.kuro.core.SnapshotCodec
import com.evyan.kuro.core.TimetableSnapshot
import com.evyan.kuro.somtoday.validateApiBase
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

@Serializable
data class WearSomtodayCredential(
    val accountId: String,
    val tenantUuid: String,
    val schoolName: String,
    val refreshToken: String,
    val apiBaseUrl: String,
) {
    fun validate(): WearSomtodayCredential {
        require(accountId == "somtoday:$tenantUuid")
        require(tenantUuid.isNotBlank() && schoolName.isNotBlank() && refreshToken.isNotBlank())
        return copy(apiBaseUrl = validateApiBase(apiBaseUrl))
    }
}

class WearAccountStore(context: Context) {
    private val encrypted = EncryptedValueStore(context, "kuro.wear.somtoday")
    private val schedules = context.getSharedPreferences("kuro_wear_schedule", Context.MODE_PRIVATE)

    fun credential(): WearSomtodayCredential? {
        val value = encrypted.read() ?: return null
        return try {
            SnapshotCodec.json.decodeFromString<WearSomtodayCredential>(value).validate()
        } catch (error: SerializationException) {
            throw IllegalStateException("The saved watch account is invalid; reconnect from KURO on your phone.", error)
        } catch (error: IllegalArgumentException) {
            throw IllegalStateException("The saved watch account is invalid; reconnect from KURO on your phone.", error)
        }
    }

    fun saveCredential(credential: WearSomtodayCredential) {
        encrypted.write(SnapshotCodec.json.encodeToString(credential.validate()))
    }

    fun clearAccount() {
        encrypted.clear()
        check(schedules.edit().remove("timetable").commit()) { "Unable to clear the watch timetable cache." }
    }

    fun timetable(): TimetableSnapshot? {
        val value = schedules.getString("timetable", null) ?: return null
        return try {
            SnapshotCodec.decodeTimetable(value)
        } catch (error: SerializationException) {
            check(schedules.edit().remove("timetable").commit()) {
                "Unable to remove the invalid watch timetable cache."
            }
            null
        }
    }

    fun saveTimetable(snapshot: TimetableSnapshot) {
        check(
            schedules.edit()
                .putString("timetable", SnapshotCodec.encode(snapshot))
                .commit(),
        ) { "Unable to save the watch timetable cache." }
    }
}

private class EncryptedValueStore(context: Context, private val keyAlias: String) {
    private val preferences = context.getSharedPreferences("kuro_wear_credentials", Context.MODE_PRIVATE)

    @Synchronized
    fun read(): String? {
        val encoded = preferences.getString("somtoday", null) ?: return null
        return try {
            val payload = Base64.decode(encoded, Base64.NO_WRAP)
            require(payload.isNotEmpty())
            val ivSize = payload[0].toInt()
            require(ivSize in 12..16 && payload.size > ivSize + 1)
            val iv = payload.copyOfRange(1, ivSize + 1)
            val ciphertext = payload.copyOfRange(ivSize + 1, payload.size)
            Cipher.getInstance("AES/GCM/NoPadding").run {
                init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
                doFinal(ciphertext).toString(Charsets.UTF_8)
            }
        } catch (error: GeneralSecurityException) {
            throw IllegalStateException("The saved watch account cannot be decrypted; reconnect from your phone.", error)
        } catch (error: IllegalArgumentException) {
            throw IllegalStateException("The saved watch account is invalid; reconnect from your phone.", error)
        }
    }

    @Synchronized
    fun write(value: String) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val payload = byteArrayOf(cipher.iv.size.toByte()) + cipher.iv +
            cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        check(
            preferences.edit()
                .putString("somtoday", Base64.encodeToString(payload, Base64.NO_WRAP))
                .commit(),
        ) { "Unable to save the encrypted watch account." }
    }

    @Synchronized
    fun clear() {
        check(preferences.edit().remove("somtoday").commit()) { "Unable to remove the saved watch account." }
    }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(keyAlias, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(
                KeyGenParameterSpec.Builder(
                    keyAlias,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true)
                    .build(),
            )
        }.generateKey()
    }
}
