package com.evyan.kuro.androiddata

import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ProviderId
import com.evyan.kuro.core.ProviderReference
import com.evyan.kuro.core.ProviderResult
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.datetime.Clock
import kotlinx.datetime.DatePeriod
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.plus
import kotlinx.datetime.toLocalDateTime
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.temporal.IsoFields

data class ZermeloProfile(
    val portal: String,
    val displayName: String?,
    val userType: String,
)

class ZermeloApi(
    private val credentials: EncryptedZermeloCredentialStore,
) {
    suspend fun connect(portalValue: String, linkingCodeValue: String): ZermeloProfile =
        withContext(Dispatchers.IO) {
            val portal = normalizePortal(portalValue)
                ?: throw IllegalArgumentException("Enter a valid Zermelo portal name.")
            val linkingCode = linkingCodeValue.filterNot(Char::isWhitespace)
            require(linkingCode.isNotEmpty() && linkingCode.length <= 512) {
                "Enter a valid Zermelo linking code."
            }

            val tokenUrl = "https://$portal.zportal.nl/api/v3/oauth/token" +
                "?grant_type=authorization_code&code=${encode(linkingCode)}"
            val tokenResponse = try {
                request(tokenUrl, "POST")
            } catch (_: IOException) {
                throw IllegalStateException("Unable to reach the Zermelo portal.")
            }
            if (tokenResponse.status !in 200..299) {
                throw IllegalStateException("Zermelo rejected the linking code (HTTP ${tokenResponse.status}).")
            }
            val accessToken = try {
                JSONObject(tokenResponse.body).optString("access_token").takeIf(String::isNotBlank)
            } catch (_: Exception) {
                null
            } ?: throw IllegalStateException("Zermelo returned an invalid token response.")

            val userUrl = "https://$portal.zportal.nl/api/v3/users/~me?fields=code,isEmployee"
            val userResponse = try {
                request(userUrl, "GET", accessToken)
            } catch (_: IOException) {
                throw IllegalStateException("Unable to verify the Zermelo account.")
            }
            if (userResponse.status !in 200..299) {
                throw IllegalStateException("Zermelo could not verify the linked account (HTTP ${userResponse.status}).")
            }
            val user = responseData(userResponse.body)?.optJSONObject(0)
                ?: throw IllegalStateException("Zermelo returned an invalid user response.")
            if (!user.has("isEmployee") || user.isNull("isEmployee")) {
                throw IllegalStateException("Zermelo returned an invalid user response.")
            }
            val userType = if (user.optBoolean("isEmployee")) "teacher" else "student"
            val displayName = firstText(user.opt("name"), user.opt("fullName"), user.opt("code"))
            credentials.save(
                StoredZermeloCredential(
                    portal = portal,
                    accessToken = accessToken,
                    userType = userType,
                    displayName = displayName,
                ),
            )
            ZermeloProfile(portal, displayName, userType)
        }

    suspend fun fetchTimetable(
        startDate: LocalDate,
        endDate: LocalDate,
    ): ProviderResult<TimetableSnapshot> = withContext(Dispatchers.IO) {
        val days = dateRange(startDate, endDate)
            ?: return@withContext ProviderResult.Failure(
                com.evyan.kuro.core.ProviderError.Parsing("Invalid or oversized timetable date range."),
            )
        val credential = credentials.read()
            ?: return@withContext ProviderResult.Failure(
                com.evyan.kuro.core.ProviderError.Authentication("Zermelo is not connected."),
            )
        val zone = TimeZone.currentSystemDefault()
        val lessonsByDate = days.associateWith { mutableListOf<Lesson>() }.toMutableMap()
        val weeks = days.map(::weekKey).distinct()

        for (week in weeks) {
            val userField = if (credential.userType == "teacher") "teacher" else "student"
            val url = "https://${credential.portal}.zportal.nl/api/v3/liveschedule" +
                "?$userField=~me&week=$week"
            val response = try {
                request(url, "GET", credential.accessToken)
            } catch (_: IOException) {
                return@withContext ProviderResult.Failure(
                    com.evyan.kuro.core.ProviderError.Network("Unable to reach the Zermelo timetable service."),
                )
            }
            if (response.status == 401) {
                return@withContext ProviderResult.Failure(
                    com.evyan.kuro.core.ProviderError.Authentication("Zermelo access expired. Reconnect your account."),
                )
            }
            if (response.status == 429) {
                return@withContext ProviderResult.Failure(
                    com.evyan.kuro.core.ProviderError.RateLimited(
                        response.headers["Retry-After"]?.firstOrNull()?.toLongOrNull(),
                        "Zermelo rate limit reached.",
                    ),
                )
            }
            if (response.status !in 200..299) {
                return@withContext ProviderResult.Failure(
                    com.evyan.kuro.core.ProviderError.Api(
                        response.status,
                        "Zermelo timetable request failed (HTTP ${response.status}).",
                    ),
                )
            }
            val appointments = responseData(response.body)?.optJSONObject(0)?.optJSONArray("appointments")
                ?: return@withContext ProviderResult.Failure(
                    com.evyan.kuro.core.ProviderError.Parsing("Zermelo returned an unrecognized timetable response."),
                )
            for (index in 0 until appointments.length()) {
                val appointment = appointments.optJSONObject(index) ?: continue
                val startEpoch = epochSeconds(appointment.opt("start")) ?: continue
                val endEpoch = epochSeconds(appointment.opt("end")) ?: continue
                if (endEpoch <= startEpoch) continue
                val start = Instant.fromEpochSeconds(startEpoch)
                val end = Instant.fromEpochSeconds(endEpoch)
                val localStart = start.toLocalDateTime(zone)
                val localEnd = end.toLocalDateTime(zone)
                val date = localStart.date
                val target = lessonsByDate[date] ?: continue
                val subjects = textList(appointment.optJSONArray("subjects"))
                val teachers = textList(appointment.optJSONArray("teachers"))
                val rooms = textList(appointment.optJSONArray("locations"))
                val groups = textList(appointment.optJSONArray("groups"))
                val appointmentId = optionalText(appointment.opt("id"))
                val version = optionalText(appointment.opt("version"))
                val appointmentType = optionalText(appointment.opt("appointmentType"))
                val remark = optionalText(appointment.opt("schedulerRemark"))
                val note = listOfNotNull(
                    appointmentType?.let { "Type: $it" },
                    remark,
                ).joinToString("\n").ifBlank { null }
                val id = appointmentId?.let { "zermelo:${credential.accountId}:$it" }
                    ?: "zermelo:${credential.accountId}:$startEpoch:$endEpoch:${subjects.joinToString(",")}"

                target += Lesson(
                    id = id,
                    period = optionalText(appointment.opt("startTimeSlotName"))
                        ?.let { Regex("\\d+").find(it)?.value?.toIntOrNull() },
                    subject = subjects.firstOrNull(),
                    teacher = teachers.firstOrNull(),
                    room = rooms.firstOrNull(),
                    startTime = localStart.time.toString().take(5),
                    endTime = localEnd.time.toString().take(5),
                    status = if (appointment.optBoolean("cancelled")) LessonStatus.cancelled
                    else LessonStatus.scheduled,
                    note = note,
                    subjects = subjects.takeIf { it.size > 1 },
                    teachers = teachers.takeIf { it.size > 1 },
                    rooms = rooms.takeIf { it.size > 1 },
                    groups = groups.takeIf { it.isNotEmpty() },
                    source = ProviderId.zermelo,
                    providerId = "zermelo",
                    providerReference = ProviderReference(
                        providerId = ProviderId.zermelo,
                        accountId = credential.accountId,
                        providerAppointmentId = appointmentId,
                        providerVersion = version,
                    ),
                    startAt = start,
                    endAt = end,
                    timezone = zone.id,
                )
            }
        }

        val fetchedAt = Clock.System.now()
        val normalizedDays = lessonsByDate.map { (date, lessons) ->
            com.evyan.kuro.core.ScheduleDay(
                date = date,
                lessons = lessons.sortedBy(Lesson::startTime),
                providerId = ProviderId.zermelo,
            )
        }
        ProviderResult.Success(
            TimetableSnapshot(
                snapshotId = "zermelo-${credential.accountId}-$startDate-$endDate-$fetchedAt",
                providerId = ProviderId.zermelo,
                accountId = credential.accountId,
                startDate = startDate,
                endDate = endDate,
                fetchedAt = fetchedAt,
                revision = "$startDate-$endDate-${normalizedDays.hashCode()}",
                timezone = zone.id,
                completeness = "full",
                warnings = emptyList(),
                days = normalizedDays,
            ),
        )
    }

    private fun request(
        address: String,
        method: String,
        accessToken: String? = null,
    ): HttpResult {
        val connection = (URL(address).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 15_000
            readTimeout = 20_000
            instanceFollowRedirects = false
            setRequestProperty("Accept", "application/json")
            accessToken?.let { setRequestProperty("Authorization", "Bearer $it") }
        }
        return try {
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            HttpResult(
                status = status,
                body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty(),
                headers = connection.headerFields
                    .filterKeys { it != null }
                    .mapKeys { it.key!! },
            )
        } finally {
            connection.disconnect()
        }
    }

    private fun responseData(body: String): JSONArray? {
        return try {
            val response = JSONObject(body).optJSONObject("response") ?: return null
            if (response.optInt("status", 200) >= 400) return null
            response.optJSONArray("data")
        } catch (_: Exception) {
            null
        }
    }

    private fun dateRange(start: LocalDate, end: LocalDate): List<LocalDate>? {
        if (end < start || end.toEpochDays() - start.toEpochDays() > 30) return null
        val result = mutableListOf<LocalDate>()
        var date = start
        while (date <= end) {
            result += date
            date = date.plus(DatePeriod(days = 1))
        }
        return result
    }

    private fun weekKey(date: LocalDate): String {
        val javaDate = java.time.LocalDate.parse(date.toString())
        val year = javaDate.get(IsoFields.WEEK_BASED_YEAR)
        val week = javaDate.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR)
        return "$year${week.toString().padStart(2, '0')}"
    }

    private fun epochSeconds(value: Any?): Long? {
        val raw = (value as? Number)?.toLong() ?: return null
        if (raw <= 0) return null
        return if (raw > 10_000_000_000L) raw / 1000 else raw
    }

    private fun textList(array: JSONArray?): List<String> {
        if (array == null) return emptyList()
        return (0 until array.length()).mapNotNull { index ->
            val item = array.opt(index)
            if (item is JSONObject) {
                firstText(item.opt("name"), item.opt("abbreviation"), item.opt("shortName"), item.opt("code"), item.opt("id"))
            } else {
                optionalText(item)
            }
        }.distinct()
    }

    private fun firstText(vararg values: Any?): String? =
        values.firstNotNullOfOrNull(::optionalText)

    private fun optionalText(value: Any?): String? = when (value) {
        is String -> value.trim().ifBlank { null }
        is Number -> value.toString()
        else -> null
    }

    private fun normalizePortal(value: String): String? =
        value.trim().lowercase().takeIf { it.matches(Regex("[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")) }

    private fun encode(value: String): String = URLEncoder.encode(value, Charsets.UTF_8.name())

    private data class HttpResult(
        val status: Int,
        val body: String,
        val headers: Map<String, List<String>>,
    )
}
