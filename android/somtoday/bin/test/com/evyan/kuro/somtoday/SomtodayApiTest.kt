package com.evyan.kuro.somtoday

import com.evyan.kuro.core.ProviderError
import com.evyan.kuro.core.ProviderResult
import kotlinx.coroutines.runBlocking
import kotlinx.datetime.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SomtodayApiTest {
    @Test
    fun timetablePagesAndCreatesEmptyDays() = runBlocking {
        var appointmentPage = 0
        val transport = SomtodayTransport { request ->
            when {
                request.url.contains("/leerlingen") -> HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":42}]}]}""",
                )
                request.url.contains("/afspraken") -> {
                    appointmentPage++
                    HttpResponse(
                        200,
                        mapOf("Content-Range" to if (appointmentPage == 1) "items 0-0/2" else "items 1-1/2"),
                        if (appointmentPage == 1) {
                            """{"items":[{"links":[{"id":1}],"additionalObjects":{"vak":{"naam":"Math"},"docentAfkortingen":"JD"},"locatie":"A1","beginDatumTijd":"2026-12-21T09:00:00+01:00","eindDatumTijd":"2026-12-21T09:45:00+01:00","beginLesuur":1,"afspraakStatus":"ACTIEF"}]}"""
                        } else {
                            """{"items":[{"links":[{"id":2}],"beginDatumTijd":"2026-12-22T10:00:00+01:00","eindDatumTijd":"2026-12-22T10:45:00+01:00","afspraakStatus":"GEANNULEERD"}]}"""
                        },
                    )
                }
                else -> error("Unexpected URL")
            }
        }
        val api = SomtodayApi(transport, FixedToken(), "account-1", "https://api.somtoday.nl", pageSize = 1)

        val result = api.fetchTimetable(LocalDate.parse("2026-12-21"), LocalDate.parse("2026-12-23"))

        assertTrue(result is ProviderResult.Success)
        val snapshot = (result as ProviderResult.Success).value
        assertEquals(3, snapshot.days.size)
        assertEquals("Math", snapshot.days[0].lessons.single().subject)
        assertEquals("JD", snapshot.days[0].lessons.single().teacher)
        assertEquals("cancelled", snapshot.days[1].lessons.single().status.name)
        assertTrue(snapshot.days[2].lessons.isEmpty())
    }

    @Test
    fun homeworkPartialErrorsDoNotFailTimetableOrDiscardOtherEndpoints() = runBlocking {
        val transport = SomtodayTransport { request ->
            when {
                request.url.contains("/leerlingen") -> HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":42}]}]}""",
                )
                request.url.contains("dagtoekenningen") -> HttpResponse(500, emptyMap(), "")
                else -> HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":88}],"datumTijd":"2026-12-22T16:00:00+01:00","gemaakt":false,"studiewijzerItem":{"onderwerp":"Reading","omschrijving":"Chapter 4"} }]}""",
                )
            }
        }
        val api = SomtodayApi(transport, FixedToken(), "account-1", "https://api.somtoday.nl")

        val result = api.fetchHomework(LocalDate.parse("2026-12-21"), LocalDate.parse("2026-12-25"))

        assertTrue(result is ProviderResult.Success)
        val snapshot = (result as ProviderResult.Success).value
        assertEquals("partial", snapshot.completeness)
        assertEquals(1, snapshot.warnings.size)
        assertEquals("Reading", snapshot.assignments.first().title)
    }

    @Test
    fun invalidRangeIsRejectedBeforeNetworkRequest() = runBlocking {
        val api = SomtodayApi(
            SomtodayTransport { error("No request expected") },
            FixedToken(),
            "account-1",
            "https://api.somtoday.nl",
        )
        val tooLong = api.fetchTimetable(
            LocalDate.parse("2026-12-01"),
            LocalDate.parse("2027-01-05"),
        )
        assertTrue(tooLong is ProviderResult.Failure)
        assertTrue((tooLong as ProviderResult.Failure).error is ProviderError.Api)
    }

    @Test
    fun paginationLimitIsAnExplicitFailureWhenFullPagesHaveNoRangeHeader() = runBlocking {
        val transport = SomtodayTransport { request ->
            if (request.url.contains("/leerlingen")) {
                HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":42}]}]}""",
                )
            } else {
                HttpResponse(
                    200,
                    emptyMap(),
                    """{"items":[{"links":[{"id":1}],"beginDatumTijd":"2026-12-21T09:00:00+01:00","eindDatumTijd":"2026-12-21T09:45:00+01:00"}]}""",
                )
            }
        }
        val api = SomtodayApi(
            transport,
            FixedToken(),
            "account-1",
            "https://api.somtoday.nl",
            pageSize = 1,
            maxPages = 2,
        )

        val result = api.fetchTimetable(LocalDate.parse("2026-12-21"), LocalDate.parse("2026-12-21"))

        assertTrue(result is ProviderResult.Failure)
        assertTrue((result as ProviderResult.Failure).error is ProviderError.Pagination)
    }

    private class FixedToken : SomtodayTokenProvider {
        override suspend fun accessToken(forceRefresh: Boolean): String = "test-token"
    }
}

class ApiBaseValidationTest {
    @Test
    fun rejectsNonSomtodayOrInsecureHost() {
        assertEquals("https://api.somtoday.nl", validateApiBase("https://api.somtoday.nl/"))
        assertTrue(runCatching { validateApiBase("http://api.somtoday.nl") }.isFailure)
        assertTrue(runCatching { validateApiBase("https://example.invalid") }.isFailure)
    }
}
