package com.evyan.kuro

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.MessageDigest
import java.util.Base64

class SomtodayOAuthSecurityTest {
    @Test
    fun stateIsRandomAndComparedWithoutAcceptingDifferentValues() {
        val first = SomtodayOAuthSecurity.newState()
        val second = SomtodayOAuthSecurity.newState()

        assertEquals(43, first.length)
        assertNotEquals(first, second)
        assertTrue(SomtodayOAuthSecurity.stateMatches(first, first))
        assertFalse(SomtodayOAuthSecurity.stateMatches(first, "$first-x"))
    }

    @Test
    fun pkceChallengeUsesS256() {
        val verifier = SomtodayOAuthSecurity.newCodeVerifier()
        val expected = Base64.getUrlEncoder().withoutPadding().encodeToString(
            MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)),
        )

        assertEquals(expected, SomtodayOAuthSecurity.codeChallenge(verifier))
        assertEquals("S256", SomtodayOAuthSecurity.CODE_CHALLENGE_METHOD)
    }

    @Test
    fun acceptsOnlyDocumentedCallbackUris() {
        assertTrue(
            SomtodayOAuthSecurity.isAllowedCallbackUri(
                "somtoday://nl.topicus.somtoday.leerling/oauth/callback?code=sample&state=state",
            ),
        )
        assertTrue(
            SomtodayOAuthSecurity.isAllowedCallbackUri(
                "somtoday://nl.topicus.somtoday.leerling:443/oauth/callback?code=sample&state=state",
            ),
        )
        assertTrue(
            SomtodayOAuthSecurity.isAllowedCallbackUri(
                "somtoday://nl.topicus.leerling:443/oauth/callback?code=sample&state=state",
            ),
        )
        assertFalse(SomtodayOAuthSecurity.isAllowedCallbackUri("https://example.invalid/callback"))
        assertFalse(
            SomtodayOAuthSecurity.isAllowedCallbackUri(
                "somtoday://attacker@nl.topicus.somtoday.leerling/oauth/callback",
            ),
        )
        assertFalse(
            SomtodayOAuthSecurity.isAllowedCallbackUri(
                "somtoday://nl.topicus.somtoday.leerling/other",
            ),
        )
        assertFalse(
            SomtodayOAuthSecurity.isAllowedCallbackUri(
                "somtodayleerling://oauth:443/callback?code=sample&state=state",
            ),
        )
    }

    @Test
    fun diagnosticCodesCannotIncludeFreeformOrSensitiveErrorText() {
        assertEquals("invalid_client", SomtodayOAuthSecurity.safeDiagnosticCode("invalid_client"))
        assertEquals("unknown", SomtodayOAuthSecurity.safeDiagnosticCode("Token rejected: secret"))
        assertEquals("unknown", SomtodayOAuthSecurity.safeDiagnosticCode(null))
    }
}
