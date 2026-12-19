package com.evyan.kuro.androiddata

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal class EncryptedPreferences(
    context: Context,
    private val fileName: String,
    private val keyAlias: String,
) {
    private val preferences = context.getSharedPreferences(fileName, Context.MODE_PRIVATE)

    @Synchronized
    fun read(name: String): String? {
        val encoded = preferences.getString(name, null) ?: return null
        return try {
            val payload = Base64.decode(encoded, Base64.NO_WRAP)
            require(payload.isNotEmpty()) { "Stored secure data is empty." }
            val ivSize = payload[0].toInt()
            require(ivSize in 12..16)
            require(payload.size > ivSize + 1)
            val iv = payload.copyOfRange(1, ivSize + 1)
            val ciphertext = payload.copyOfRange(ivSize + 1, payload.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
            cipher.doFinal(ciphertext).toString(Charsets.UTF_8)
        } catch (error: GeneralSecurityException) {
            throw IllegalStateException("Stored secure data cannot be decrypted.", error)
        } catch (error: IllegalArgumentException) {
            throw IllegalStateException("Stored secure data is invalid.", error)
        }
    }

    @Synchronized
    fun write(name: String, value: String) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val ciphertext = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        val payload = byteArrayOf(cipher.iv.size.toByte()) + cipher.iv + ciphertext
        check(preferences.edit().putString(name, Base64.encodeToString(payload, Base64.NO_WRAP)).commit()) {
            "Unable to persist encrypted KURO data."
        }
    }

    @Synchronized
    fun remove(name: String) {
        check(preferences.edit().remove(name).commit()) {
            "Unable to remove encrypted KURO data."
        }
    }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = store.getKey(keyAlias, null) as? SecretKey
        if (existing != null) return existing
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(
                keyAlias,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build(),
        )
        return generator.generateKey()
    }
}
