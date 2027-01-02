package com.evyan.kuro.wear

import com.evyan.kuro.core.SnapshotCodec
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class WearSomtodayCredentialTest {
    @Test
    fun `credential round trips using the shared JSON format`() {
        val credential = validCredential()

        val decoded = SnapshotCodec.json.decodeFromString<WearSomtodayCredential>(
            SnapshotCodec.json.encodeToString(credential),
        )

        assertEquals(credential, decoded.validate())
    }

    @Test
    fun `credential cannot claim a different Somtoday tenant`() {
        val credential = validCredential().copy(accountId = "somtoday:another-tenant")

        assertThrows(IllegalArgumentException::class.java) {
            credential.validate()
        }
    }

    @Test
    fun `credential rejects non Somtoday API hosts`() {
        val credential = validCredential().copy(apiBaseUrl = "https://example.com")

        assertThrows(IllegalArgumentException::class.java) {
            credential.validate()
        }
    }

    private fun validCredential() = WearSomtodayCredential(
        accountId = "somtoday:tenant-uuid",
        tenantUuid = "tenant-uuid",
        schoolName = "Example school",
        refreshToken = "refresh-token",
        apiBaseUrl = "https://api.somtoday.nl",
    )
}
