package com.evyan.kuro.somtoday

import com.evyan.kuro.core.ProviderError
import com.evyan.kuro.core.HomeworkPageCursor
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
    fun homeworkReturnsCursorAfterPageLimitAndLoadsRemainingAssignments() = runBlocking {
        val homeworkRequests = mutableListOf<String>()
        val otherEndpointRequests = mutableMapOf<String, Int>()
        val transport = SomtodayTransport { request ->
            when {
                request.url.contains("/leerlingen") -> HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":42}]}]}""",
                )
                request.url.contains("afspraaktoekenningen") -> {
                    val range = request.url.substringAfter("items=")
                    homeworkRequests += range
                    val offset = range.substringBefore("-").toInt()
                    HttpResponse(
                        200,
                        mapOf("Content-Range" to "items $offset-$offset/3"),
                        """{"items":[{"links":[{"id":${offset + 10}}],"datumTijd":"2026-12-22T16:00:00+01:00","studiewijzerItem":{"onderwerp":"Assignment $offset"}}]}""",
                    )
                }
                request.url.contains("dagtoekenningen") || request.url.contains("weektoekenningen") -> {
                    val endpoint = request.url.substringBefore("?").substringAfterLast("/")
                    otherEndpointRequests[endpoint] = (otherEndpointRequests[endpoint] ?: 0) + 1
                    HttpResponse(200, mapOf("Content-Range" to "items 0-0/0"), """{"items":[]}""")
                }
                else -> error("Unexpected URL: ${request.url}")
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

        val firstPage = api.fetchHomeworkPage(
            LocalDate.parse("2026-12-21"),
            LocalDate.parse("2026-12-25"),
        )
        assertTrue(firstPage is ProviderResult.Success)
        val firstSnapshot = (firstPage as ProviderResult.Success).value
        assertEquals(2, firstSnapshot.assignments.size)
        assertEquals(HomeworkPageCursor(appointmentOffset = 2), firstSnapshot.nextPage)

        val secondPage = api.fetchHomeworkPage(
            LocalDate.parse("2026-12-21"),
            LocalDate.parse("2026-12-25"),
            firstSnapshot.nextPage!!,
        )
        assertTrue(secondPage is ProviderResult.Success)
        val secondSnapshot = (secondPage as ProviderResult.Success).value
        assertEquals(1, secondSnapshot.assignments.size)
        assertEquals(null, secondSnapshot.nextPage)
        assertEquals(listOf("0-0", "1-1", "2-2"), homeworkRequests)
        assertEquals(listOf(1, 1), otherEndpointRequests.values.toList())
    }

    @Test
    fun gradesUseRangePaginationAndOmitPrecomputedAverages() = runBlocking {
        var gradePage = 0
        val transport = SomtodayTransport { request ->
            when {
                request.url.contains("/leerlingen") -> HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":42}]}]}""",
                )
                request.url.contains("/resultaten/huidigVoorLeerling/42") -> {
                    gradePage++
                    assertEquals(
                        if (gradePage == 1) "items=0-1" else "items=2-3",
                        request.headers["Range"],
                    )
                    assertTrue(!request.url.contains("items="))
                    HttpResponse(
                        200,
                        mapOf(
                            "Content-Range" to if (gradePage == 1) "items 0-1/3" else "items 2-2/3",
                        ),
                        if (gradePage == 1) {
                            """{"items":[{"links":[{"id":101}],"resultaat":"6,8","geldendResultaat":"7.1","datumInvoer":"2026-12-19T13:41:11.805+01:00","type":"Toetskolom","vak":{"naam":"Math"}},{"links":[{"id":100}],"resultaat":"8.0","datumInvoer":"2026-12-19T13:41:11.805+01:00","type":"ToetssoortGemiddeldeKolom","vak":{"naam":"Math"}}]}"""
                        } else {
                            """{"items":[{"links":[{"id":102}],"resultaat":"5.4","datumInvoer":"2026-12-20T13:41:11.805+01:00","type":"Toetskolom","teltNietmee":true,"vak":{"naam":"Math"}}]}"""
                        },
                    )
                }
                else -> error("Unexpected URL")
            }
        }
        val api = SomtodayApi(
            transport,
            FixedToken(),
            "account-1",
            "https://api.somtoday.nl",
            pageSize = 2,
        )

        val result = api.fetchGrades()

        assertTrue(result is ProviderResult.Success)
        val snapshot = (result as ProviderResult.Success).value
        assertEquals(2, gradePage)
        assertEquals(1, snapshot.grades.size)
        assertEquals("somtoday:account-1:101", snapshot.grades.single().id)
        assertEquals(7.1, snapshot.grades.single().score, 0.001)
        assertEquals("Math", snapshot.grades.single().subject)
    }

    @Test
    fun gradeNotFoundErrorNamesEndpointAndRedactsStudentId() = runBlocking {
        val transport = SomtodayTransport { request ->
            if (request.url.contains("/leerlingen")) {
                HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":42}]}]}""",
                )
            } else {
                HttpResponse(404, emptyMap(), "")
            }
        }
        val api = SomtodayApi(transport, FixedToken(), "account-1", "https://api.somtoday.nl")

        val result = api.fetchGrades()

        assertTrue(result is ProviderResult.Failure)
        val message = (result as ProviderResult.Failure).error.message
        assertTrue(message.contains("/rest/v1/resultaten/huidigVoorLeerling/{studentId}"))
        assertTrue(!message.contains("42"))
    }

    @Test
    fun debugGradeNotFoundErrorIncludesProviderMessage() = runBlocking {
        val transport = SomtodayTransport { request ->
            if (request.url.contains("/leerlingen")) {
                HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":42}]}]}""",
                )
            } else {
                HttpResponse(
                    404,
                    mapOf("Content-Type" to "application/json"),
                    """{"message":"Result endpoint disabled; access_token=secret-test-value"}""",
                )
            }
        }
        val api = SomtodayApi(
            transport,
            FixedToken(),
            "account-1",
            "https://api.somtoday.nl",
            includeServerErrorDetails = true,
        )

        val result = api.fetchGrades()

        assertTrue(result is ProviderResult.Failure)
        val message = (result as ProviderResult.Failure).error.message
        assertTrue(message.contains("Result endpoint disabled"))
        assertTrue(message.contains("access_token=[redacted]"))
        assertTrue(!message.contains("secret-test-value"))
    }

    @Test
    fun grade404RetriesUsingHomeworkStyleItemsQuery() = runBlocking {
        val gradeRequests = mutableListOf<Pair<String?, Boolean>>()
        val transport = SomtodayTransport { request ->
            when {
                request.url.contains("/leerlingen") -> HttpResponse(
                    200,
                    mapOf("Content-Range" to "items 0-0/1"),
                    """{"items":[{"links":[{"id":42}]}]}""",
                )
                request.url.contains("/resultaten/huidigVoorLeerling/42") -> {
                    val range = request.headers["Range"]
                    val hasQueryItems = request.url.contains("items=0-99")
                    gradeRequests += range to hasQueryItems
                    if (range != null) {
                        HttpResponse(404, emptyMap(), "")
                    } else {
                        HttpResponse(
                            200,
                            mapOf("Content-Range" to "items 0-0/1"),
                            """{"items":[{"links":[{"id":101}],"resultaat":"7.8","datumInvoer":"2026-12-21T13:00:00+01:00","type":"Toetskolom","vak":{"naam":"Dutch"}}]}""",
                        )
                    }
                }
                else -> error("Unexpected URL")
            }
        }
        val api = SomtodayApi(transport, FixedToken(), "account-1", "https://api.somtoday.nl")

        val result = api.fetchGrades()

        assertEquals(
            listOf("items=0-99" to false, null to true),
            gradeRequests,
        )
        assertTrue(result is ProviderResult.Success)
        assertEquals(1, (result as ProviderResult.Success).value.grades.size)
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
