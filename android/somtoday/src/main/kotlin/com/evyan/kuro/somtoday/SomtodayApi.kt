package com.evyan.kuro.somtoday

import com.evyan.kuro.core.HomeworkAssignment
import com.evyan.kuro.core.HomeworkSnapshot
import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ProviderCapabilities
import com.evyan.kuro.core.ProviderError
import com.evyan.kuro.core.ProviderId
import com.evyan.kuro.core.ProviderReference
import com.evyan.kuro.core.ProviderResult
import com.evyan.kuro.core.ScheduleDay
import com.evyan.kuro.core.ScheduleProvider
import com.evyan.kuro.core.ScheduleWarning
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.coroutines.CancellationException
import kotlinx.datetime.Clock
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalTime
import kotlinx.datetime.toLocalDateTime
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

class SomtodayApi(
    private val transport: SomtodayTransport,
    private val tokens: SomtodayTokenProvider,
    private val accountId: String,
    apiBaseUrl: String,
    private val timezone: String = "Europe/Amsterdam",
    private val pageSize: Int = 100,
    private val maxPages: Int = 20,
    private val maxTimetableDays: Int = 31,
) : ScheduleProvider {
    private val apiBaseUrl = validateApiBase(apiBaseUrl)
    private val json = Json { ignoreUnknownKeys = true }

    override val id: ProviderId = ProviderId.somtoday
    override val capabilities = ProviderCapabilities(
        timetableRange = true,
        homework = true,
        cancellation = true,
        replacement = true,
        grades = false,
    )

    override suspend fun fetchTimetable(
        startDate: LocalDate,
        endDate: LocalDate,
    ): ProviderResult<TimetableSnapshot> {
        val numberOfDays = (endDate.toEpochDays() - startDate.toEpochDays()) + 1
        if (numberOfDays < 1 || numberOfDays > maxTimetableDays) {
            return ProviderResult.Failure(
                ProviderError.Api(400, "The requested timetable range is invalid or too large."),
            )
        }
        val student = resolveStudentId()
        if (student is ProviderResult.Failure) return student
        val studentId = (student as ProviderResult.Success).value
        val params = listOf(
            "sort" to "asc-id",
            "additional" to "vak",
            "additional" to "docentAfkortingen",
            "additional" to "leerlingen",
            "begindatum" to startDate.toString(),
            "einddatum" to endDate.toString(),
        )
        val fetched = paged("/rest/v1/afspraken", params)
        if (fetched is ProviderResult.Failure) return fetched
        val items = (fetched as ProviderResult.Success).value
        val lessons = items.mapNotNull { parseLesson(it, studentId) }
        val byDate = lessons.groupBy { it.startAt.toLocalDateInTimeZone(timezone) }
        val days = (0 until numberOfDays).map { offset ->
            val date = LocalDate.fromEpochDays(startDate.toEpochDays() + offset)
            ScheduleDay(
                date = date,
                lessons = byDate[date].orEmpty().sortedBy { it.startAt },
                providerId = ProviderId.somtoday,
            )
        }
        val now = Clock.System.now()
        val snapshot = TimetableSnapshot(
            snapshotId = "somtoday-$accountId-${startDate}-$endDate-${now.toEpochMilliseconds()}",
            providerId = ProviderId.somtoday,
            accountId = accountId,
            startDate = startDate,
            endDate = endDate,
            fetchedAt = now,
            revision = revision(days),
            timezone = timezone,
            completeness = "full",
            warnings = emptyList(),
            days = days,
        )
        return ProviderResult.Success(snapshot)
    }

    override suspend fun fetchHomework(
        startDate: LocalDate,
        endDate: LocalDate,
    ): ProviderResult<HomeworkSnapshot> {
        if (endDate < startDate) {
            return ProviderResult.Failure(ProviderError.Api(400, "The homework date range is invalid."))
        }
        val studentResult = resolveStudentId()
        if (studentResult is ProviderResult.Failure) return studentResult
        val studentId = (studentResult as ProviderResult.Success).value
        val endpointPaths = listOf(
            "studiewijzeritemafspraaktoekenningen",
            "studiewijzeritemdagtoekenningen",
            "studiewijzeritemweektoekenningen",
        )
        val assignments = linkedMapOf<String, HomeworkAssignment>()
        val warnings = mutableListOf<ScheduleWarning>()
        var unauthorized: ProviderError? = null

        endpointPaths.forEach { endpoint ->
            val params = listOf(
                "begintNaOfOp" to startDate.toString(),
                "additional" to "swigemaaktVinkjes",
                "additional" to "lesgroep",
                "additional" to "leerlingen",
                "geenDifferentiatieOfGedifferentieerdVoorLeerling" to studentId,
            )
            when (val result = paged("/rest/v1/$endpoint", params)) {
                is ProviderResult.Failure -> {
                    if (result.error is ProviderError.Authentication) {
                        unauthorized = result.error
                    } else {
                        warnings += ScheduleWarning(
                            code = "PARTIAL_DATA",
                            section = "homework",
                            message = "$endpoint could not be loaded (${result.error.message}).",
                        )
                    }
                }
                is ProviderResult.Success -> result.value
                    .mapNotNull { parseHomework(it, studentId, startDate, endDate) }
                    .forEach { assignments[it.id] = it }
            }
        }

        unauthorized?.let { return ProviderResult.Failure(it) }
        val now = Clock.System.now()
        val values = assignments.values.sortedWith(
            compareBy<HomeworkAssignment>({ it.dueAt ?: Instant.DISTANT_FUTURE }, { it.title }),
        )
        val snapshot = HomeworkSnapshot(
            snapshotId = "somtoday-homework-$accountId-${startDate}-$endDate-${now.toEpochMilliseconds()}",
            providerId = ProviderId.somtoday,
            accountId = accountId,
            startDate = startDate,
            endDate = endDate,
            fetchedAt = now,
            revision = values.joinToString("|") { "${it.id}:${it.dueAt}:${it.completed}" },
            completeness = if (warnings.isEmpty()) "full" else "partial",
            warnings = warnings,
            assignments = values,
        )
        return ProviderResult.Success(snapshot, warnings)
    }

    private suspend fun resolveStudentId(): ProviderResult<String> {
        val result = paged("/rest/v1/leerlingen", emptyList())
        if (result is ProviderResult.Failure) return result
        val ids = (result as ProviderResult.Success).value
            .mapNotNull { it.firstLinkId() }
            .distinct()
        return when (ids.size) {
            1 -> ProviderResult.Success(ids.single())
            0 -> ProviderResult.Failure(
                ProviderError.Parsing("Somtoday returned no identifiable student."),
            )
            else -> ProviderResult.Failure(
                ProviderError.Parsing("Somtoday returned multiple students; select one account."),
            )
        }
    }

    private suspend fun paged(
        path: String,
        params: List<Pair<String, String>>,
    ): ProviderResult<List<JsonObject>> {
        val items = mutableListOf<JsonObject>()
        for (page in 0 until maxPages) {
            val first = page * pageSize
            val last = first + pageSize - 1
            val query = params + ("items" to "$first-$last")
            val url = "$apiBaseUrl$path?${query.joinToString("&") { "${encode(it.first)}=${encode(it.second)}" }}"
            val response = authorizedRequest(url)
            if (response is ProviderResult.Failure) return response
            val http = (response as ProviderResult.Success).value
            if (http.statusCode !in 200..299) {
                return ProviderResult.Failure(http.toProviderError())
            }
            val body = try {
                json.parseToJsonElement(http.body).jsonObject
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                return ProviderResult.Failure(
                    ProviderError.Parsing("Somtoday returned invalid JSON: ${error.message.orEmpty()}"),
                )
            }
            val pageItems = body["items"]?.asArray().orEmpty().mapNotNull { it as? JsonObject }
            items += pageItems
            val contentRange = http.header("Content-Range")
            if (contentRange == null) {
                if (pageItems.size < pageSize) break
                if (page == maxPages - 1) {
                    return ProviderResult.Failure(
                        ProviderError.Pagination("Somtoday pagination could not be completed after $maxPages pages."),
                    )
                }
                continue
            }
            val match = CONTENT_RANGE.matchEntire(contentRange.trim())
            if (match == null) {
                if (pageItems.size < pageSize) break
                return ProviderResult.Failure(
                    ProviderError.Pagination("Somtoday returned invalid pagination metadata."),
                )
            }
            val receivedEnd = match.groupValues[2].toIntOrNull() ?: break
            val total = match.groupValues[3].takeUnless { it == "*" }?.toIntOrNull()
            if (pageItems.isEmpty() || receivedEnd < first || pageItems.size < pageSize) break
            if (total != null && receivedEnd + 1 >= total) break
            if (page == maxPages - 1) {
                return ProviderResult.Failure(
                    ProviderError.Pagination("Somtoday returned more than $maxPages pages."),
                )
            }
        }
        return ProviderResult.Success(items)
    }

    private suspend fun authorizedRequest(url: String): ProviderResult<HttpResponse> {
        val firstToken = try {
            tokens.accessToken()
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            return ProviderResult.Failure(
                ProviderError.Authentication("Somtoday session has expired. Reconnect your account."),
            )
        }
        val first = try {
            transport.execute(HttpRequest("GET", url, headers(firstToken)))
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            return ProviderResult.Failure(
                ProviderError.Network("Could not reach Somtoday. Check your connection."),
            )
        }
        if (first.statusCode != 401) return classifyHttp(first)
        val refreshed = try {
            tokens.accessToken(forceRefresh = true)
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            return ProviderResult.Failure(
                ProviderError.Authentication("Somtoday session expired; reconnect is required."),
            )
        }
        val retry = try {
            transport.execute(HttpRequest("GET", url, headers(refreshed)))
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            return ProviderResult.Failure(
                ProviderError.Network("Could not retry the Somtoday request."),
            )
        }
        if (retry.statusCode == 401) {
            return ProviderResult.Failure(
                ProviderError.Authentication("Somtoday rejected the refreshed session."),
            )
        }
        return classifyHttp(retry)
    }

    private fun classifyHttp(response: HttpResponse): ProviderResult<HttpResponse> =
        when (response.statusCode) {
            in 200..299 -> ProviderResult.Success(response)
            401 -> ProviderResult.Failure(
                ProviderError.Authentication("Somtoday authentication is required."),
            )
            403 -> ProviderResult.Failure(
                ProviderError.Api(403, "Somtoday denied access to this information."),
            )
            404 -> ProviderResult.Failure(
                ProviderError.Api(404, "The requested Somtoday resource was not found."),
            )
            429 -> ProviderResult.Failure(
                ProviderError.RateLimited(
                    response.header("Retry-After")?.toLongOrNull(),
                    "Somtoday rate limit reached.",
                ),
            )
            else -> ProviderResult.Failure(
                ProviderError.Api(response.statusCode, "Somtoday request failed (HTTP ${response.statusCode})."),
            )
        }

    private fun headers(token: String) = mapOf(
        "Accept" to "application/json",
        "Authorization" to "Bearer $token",
    )

    private fun parseLesson(item: JsonObject, studentId: String): Lesson? {
        val startText = item.text("beginDatumTijd") ?: return null
        val endText = item.text("eindDatumTijd") ?: return null
        val start = parseInstant(startText) ?: return null
        val end = parseInstant(endText) ?: return null
        if (end <= start) return null
        val localStart = parseLocalDateTime(startText) ?: return null
        val additional = item.obj("additionalObjects")
        val subject = additional?.obj("vak")?.text("naam")
            ?: item.obj("vak")?.text("naam")
        val teachersRaw = additional?.get("docentAfkortingen")
            ?: item["docentAfkortingen"]
        val teachers = teachersRaw.asTextList()
        val room = item.text("locatie")
        val providerAppointmentId = item.firstLinkId()
        val status = when (item.text("afspraakStatus")?.uppercase()) {
            "GEANNULEERD", "CANCELLED", "UITGEVALLEN" -> LessonStatus.cancelled
            "GEWIJZIGD", "CHANGED" -> LessonStatus.changed
            else -> LessonStatus.scheduled
        }
        val id = providerAppointmentId?.let { "somtoday:$accountId:$it" }
            ?: "somtoday:$accountId:${startText}:${endText}:${subject.orEmpty()}"
        return Lesson(
            id = id,
            period = item.int("beginLesuur"),
            subject = subject,
            teacher = teachers.joinToString().ifBlank { null },
            room = room,
            startTime = localStart.second.toString(),
            endTime = parseLocalDateTime(endText)?.second?.toString()
                ?: return null,
            status = status,
            note = item.text("omschrijving") ?: item.text("titel"),
            teachers = teachers.ifEmpty { null },
            rooms = room?.let(::listOf),
            groups = emptyList(),
            source = ProviderId.somtoday,
            providerId = providerAppointmentId,
            providerReference = ProviderReference(
                providerId = ProviderId.somtoday,
                accountId = accountId,
                providerAppointmentId = providerAppointmentId,
            ),
            startAt = start,
            endAt = end,
            timezone = timezone,
        )
    }

    private fun parseHomework(
        item: JsonObject,
        studentId: String,
        startDate: LocalDate,
        endDate: LocalDate,
    ): HomeworkAssignment? {
        val assignment = item.obj("swiToekenning")
        val studyItem = assignment?.obj("studiewijzerItem") ?: item.obj("studiewijzerItem")
        val candidateDate = sequenceOf(
            item.text("inleverDatumTijd"),
            item.text("datumTijd"),
            item.text("datum"),
            item.text("beginDatumTijd"),
            item.text("eindDatumTijd"),
            assignment?.text("inleverDatumTijd"),
            assignment?.text("datumTijd"),
            assignment?.text("datum"),
            studyItem?.text("inleverDatumTijd"),
        ).filterNotNull().firstNotNullOfOrNull(::parseDateTime)
        val dueDate = candidateDate?.first
        if (dueDate != null && dueDate !in startDate..endDate) return null
        val subject = item.obj("additionalObjects")?.obj("lesgroep")?.obj("vak")?.text("naam")
            ?: assignment?.obj("additionalObjects")?.obj("lesgroep")?.obj("vak")?.text("naam")
            ?: item.obj("lesgroep")?.obj("vak")?.text("naam")
        val title = studyItem?.text("onderwerp")
            ?: item.text("onderwerp")
            ?: subject
            ?: "Huiswerk"
        val description = studyItem?.text("omschrijving")
            ?: item.text("omschrijving")
            ?: assignment?.text("omschrijving")
        val providerId = item.firstLinkId()
            ?: assignment?.firstLinkId()
            ?: "${dueDate ?: "unknown"}:$title"
        val made = item.boolean("gemaakt")
            ?: item.obj("additionalObjects")?.obj("swigemaaktVinkjes")
                ?.array("items")?.any { it.jsonObjectOrNull()?.boolean("gemaakt") == true }
        val dueAt = sequenceOf(
            item.text("inleverDatumTijd"),
            item.text("datumTijd"),
            assignment?.text("inleverDatumTijd"),
            assignment?.text("datumTijd"),
        ).filterNotNull().firstNotNullOfOrNull(::parseInstant)
        return HomeworkAssignment(
            id = "somtoday:$accountId:$providerId",
            providerId = ProviderId.somtoday,
            accountId = accountId,
            providerAssignmentId = providerId,
            title = title,
            description = description,
            subject = subject,
            dueAt = dueAt,
            dueDate = dueDate,
            completed = made,
            completionSource = "provider",
            updatedAt = Clock.System.now(),
        )
    }

    private fun parseDateTime(value: String): Pair<LocalDate, LocalTime>? {
        val date = runCatching { LocalDate.parse(value.take(10)) }.getOrNull() ?: return null
        val time = if (value.length >= 16 && value[10] == 'T') {
            runCatching { LocalTime.parse(value.substring(11, 16)) }.getOrNull()
        } else {
            LocalTime(0, 0)
        }
        return time?.let { date to it }
    }

    private fun parseInstant(value: String): Instant? =
        runCatching { Instant.parse(value) }.getOrNull()

    private fun parseLocalDateTime(value: String): Pair<LocalDate, LocalTime>? =
        parseDateTime(value)

    private fun revision(days: List<ScheduleDay>): String =
        days.joinToString("|") { day ->
            "${day.date}:" + day.lessons.joinToString(",") {
                "${it.id}/${it.startAt}/${it.endAt}/${it.status}"
            }
        }

    private fun JsonObject.firstLinkId(): String? {
        val links = this["links"] ?: return null
        val linkItems = when (links) {
            is JsonArray -> links
            is JsonObject -> links["items"] as? JsonArray
            else -> null
        }
        return linkItems?.firstNotNullOfOrNull { link ->
            (link as? JsonObject)?.get("id")?.jsonPrimitive?.contentOrNull
        }
    }

    private fun JsonObject.obj(key: String): JsonObject? = this[key] as? JsonObject
    private fun JsonObject.text(key: String): String? =
        (this[key] as? JsonPrimitive)?.contentOrNull?.takeIf(String::isNotBlank)
    private fun JsonObject.int(key: String): Int? = text(key)?.toIntOrNull()
    private fun JsonObject.boolean(key: String): Boolean? =
        (this[key] as? JsonPrimitive)?.contentOrNull?.toBooleanStrictOrNull()
    private fun JsonObject.array(key: String): JsonArray? = this[key] as? JsonArray
    private fun JsonElement?.asArray(): JsonArray? = this as? JsonArray
    private fun JsonElement?.asTextList(): List<String> = when (this) {
        is JsonPrimitive -> contentOrNull?.split(',')?.map(String::trim)?.filter(String::isNotEmpty).orEmpty()
        is JsonArray -> mapNotNull { (it as? JsonPrimitive)?.contentOrNull }
        else -> emptyList()
    }
    private fun JsonElement.jsonObjectOrNull(): JsonObject? = this as? JsonObject
    private fun HttpResponse.header(name: String): String? =
        headers.entries.firstOrNull { it.key.equals(name, ignoreCase = true) }?.value
    private fun HttpResponse.toProviderError(): ProviderError = when (statusCode) {
        401 -> ProviderError.Authentication("Somtoday authentication is required.")
        403 -> ProviderError.Api(403, "Somtoday denied access.")
        404 -> ProviderError.Api(404, "Somtoday resource was not found.")
        429 -> ProviderError.RateLimited(header("Retry-After")?.toLongOrNull(), "Somtoday rate limit reached.")
        else -> ProviderError.Api(statusCode, "Somtoday request failed (HTTP $statusCode).")
    }

    private fun encode(value: String): String =
        URLEncoder.encode(value, StandardCharsets.UTF_8.name()).replace("+", "%20")

    private companion object {
        val CONTENT_RANGE = Regex("""items\s+(\d+)-(\d+)/(\d+|\*)""", RegexOption.IGNORE_CASE)
    }
}

fun validateApiBase(value: String): String {
    val uri = runCatching { java.net.URI(value) }
        .getOrElse { throw IllegalArgumentException("Invalid Somtoday API base URL.", it) }
    require(uri.scheme == "https") { "Somtoday API must use HTTPS." }
    require(uri.rawUserInfo == null && uri.rawQuery == null && uri.rawFragment == null) {
        "Invalid Somtoday API base URL."
    }
    val host = uri.host?.lowercase() ?: throw IllegalArgumentException("Invalid Somtoday API base URL.")
    require(host == "somtoday.nl" || host.endsWith(".somtoday.nl")) {
        "Somtoday API host is not allowed."
    }
    require(uri.path.isNullOrEmpty() || uri.path == "/") {
        "Somtoday API base URL cannot include a path."
    }
    return "${uri.scheme}://$host"
}

private fun Instant.toLocalDateInTimeZone(zoneId: String): LocalDate {
    val timeZone = kotlinx.datetime.TimeZone.of(zoneId)
    return toLocalDateTime(timeZone).date
}
