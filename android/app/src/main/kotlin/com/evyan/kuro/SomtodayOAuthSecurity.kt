package com.evyan.kuro

import java.net.URI
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64

internal object SomtodayOAuthSecurity {
    const val CODE_CHALLENGE_METHOD = "S256"

    fun newState(): String {
        val bytes = ByteArray(32).also(SecureRandom()::nextBytes)
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
    }

    fun stateMatches(expected: String, actual: String): Boolean {
        if (expected.length != actual.length) return false
        var difference = 0
        for (index in expected.indices) {
            difference = difference or (expected[index].code xor actual[index].code)
        }
        return difference == 0
    }

    fun newCodeVerifier(): String {
        val bytes = ByteArray(32).also(SecureRandom()::nextBytes)
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
    }

    fun codeChallenge(verifier: String): String =
        Base64.getUrlEncoder().withoutPadding().encodeToString(
            MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)),
        )

    fun safeDiagnosticCode(value: String?): String =
        value?.takeIf { it.matches(Regex("[A-Za-z0-9._-]{1,48}")) } ?: "unknown"

    fun isAllowedCallbackUri(value: String): Boolean {
        val uri = try {
            URI(value)
        } catch (_: java.net.URISyntaxException) {
            return false
        }
        if (uri.rawUserInfo != null || uri.rawFragment != null) return false
        return when {
            uri.scheme == "somtoday"
                && uri.host == "nl.topicus.somtoday.leerling"
                && uri.port in listOf(-1, 443)
                && uri.path == "/oauth/callback" -> true
            uri.scheme == "somtoday"
                && uri.host == "nl.topicus.leerling"
                && uri.port == 443
                && uri.path == "/oauth/callback" -> true
            else -> false
        }
    }
}
