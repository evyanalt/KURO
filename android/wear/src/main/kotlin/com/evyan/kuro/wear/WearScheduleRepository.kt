package com.evyan.kuro.wear

import android.content.Context
import android.util.Log
import com.evyan.kuro.core.ProviderResult
import com.evyan.kuro.core.TimetableSnapshot
import com.evyan.kuro.somtoday.HttpRequest
import com.evyan.kuro.somtoday.HttpResponse
import com.evyan.kuro.somtoday.SomtodayApi
import com.evyan.kuro.somtoday.SomtodayTokenProvider
import com.evyan.kuro.somtoday.SomtodayTransport
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.datetime.Clock
import kotlinx.datetime.DatePeriod
import kotlinx.datetime.TimeZone
import kotlinx.datetime.plus
import kotlinx.datetime.todayIn
import kotlinx.serialization.SerializationException
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import com.evyan.kuro.core.SnapshotCodec
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

class WearScheduleRepository(private val context: Context) {
    private val store = WearAccountStore(context)
    private val transport = WearHttpTransport()

    fun cachedTimetable(): TimetableSnapshot? = store.timetable()

    suspend fun refresh(): TimetableSnapshot {
        val credential = store.credential()
            ?: throw IllegalStateException("Verbind Somtoday eerst in KURO op je telefoon.")
        val tokenProvider = WearTokenProvider(context, store, transport, credential)
        val api = SomtodayApi(
            transport = transport,
            tokens = tokenProvider,
            accountId = credential.accountId,
            apiBaseUrl = credential.apiBaseUrl,
        )
        val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
        val result = api.fetchTimetable(today, today.plus(DatePeriod(days = 13)))
        return when (result) {
            is ProviderResult.Success -> result.value.also { snapshot ->
                store.saveTimetable(snapshot)
                WearTilesUpdater.requestAll(context)
            }
            is ProviderResult.Failure -> throw IllegalStateException(result.error.message)
        }
    }
}

private class WearTokenProvider(
    private val context: Context,
    private val store: WearAccountStore,
    private val transport: SomtodayTransport,
    initialCredential: WearSomtodayCredential,
) : SomtodayTokenProvider {
    private val mutex = Mutex()
    private var credential = initialCredential
    private var accessToken: String? = null
    private var expiresAtMillis = 0L

    override suspend fun accessToken(forceRefresh: Boolean): String = mutex.withLock {
        val now = System.currentTimeMillis()
        if (!forceRefresh && accessToken != null && expiresAtMillis - 60_000 > now) {
            return@withLock accessToken!!
        }
        val form = listOf(
            "client_id" to CLIENT_ID,
            "grant_type" to "refresh_token",
            "refresh_token" to credential.refreshToken,
            "scope" to "openid",
        ).joinToString("&") { (key, value) ->
            "${formEncode(key)}=${formEncode(value)}"
        }
        val response = transport.execute(
            HttpRequest(
                method = "POST",
                url = TOKEN_ENDPOINT,
                headers = mapOf("Content-Type" to "application/x-www-form-urlencoded"),
                body = form,
            ),
        )
        if (response.statusCode !in 200..299) {
            throw IllegalStateException("Somtoday session expired; reconnect KURO on your phone.")
        }
        val token = try {
            SnapshotCodec.json.parseToJsonElement(response.body).jsonObject
        } catch (error: SerializationException) {
            throw IllegalStateException("Somtoday returned an invalid token response.", error)
        }
        val newAccessToken = token["access_token"]?.jsonPrimitive?.content
            ?.takeIf(String::isNotBlank)
            ?: throw IllegalStateException("Somtoday did not return an access token.")
        val newRefreshToken = token["refresh_token"]?.jsonPrimitive?.content
            ?.takeIf(String::isNotBlank)
            ?: credential.refreshToken
        val apiBaseUrl = token["somtoday_api_url"]?.jsonPrimitive?.content
            ?.takeIf(String::isNotBlank)
            ?: credential.apiBaseUrl
        credential = credential.copy(
            refreshToken = newRefreshToken,
            apiBaseUrl = apiBaseUrl,
        ).validate()
        store.saveCredential(credential)
        publishUpdatedCredential(context, credential)
        accessToken = newAccessToken
        val durationSeconds = token["expires_in"]?.jsonPrimitive?.content?.toLongOrNull() ?: 3600L
        expiresAtMillis = now + durationSeconds * 1000
        newAccessToken
    }

    private fun publishUpdatedCredential(context: Context, credential: WearSomtodayCredential) {
        val payload = SnapshotCodec.json.encodeToString(credential).toByteArray(Charsets.UTF_8)
        Wearable.getNodeClient(context).connectedNodes
            .addOnSuccessListener { nodes ->
                nodes.forEach { node ->
                    Wearable.getMessageClient(context)
                        .sendMessage(node.id, WearMessagePaths.CREDENTIAL_UPDATED, payload)
                        .addOnSuccessListener {
                            Log.i(TAG, "Rotated Somtoday credential delivered to the phone.")
                        }
                        .addOnFailureListener {
                            Log.w(TAG, "Unable to sync the rotated Somtoday credential to the phone.")
                        }
                }
            }
            .addOnFailureListener {
                Log.w(TAG, "Unable to find the phone for credential sync.")
            }
    }

    companion object {
        private const val TAG = "KURO-Wear"
        private const val CLIENT_ID = "somtoday-leerling-native"
        private const val TOKEN_ENDPOINT = "https://inloggen.somtoday.nl/oauth2/token"

        private fun formEncode(value: String): String =
            URLEncoder.encode(value, StandardCharsets.UTF_8.name())
    }
}

private class WearHttpTransport : SomtodayTransport {
    override suspend fun execute(request: HttpRequest): HttpResponse =
        kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            val connection = (URL(request.url).openConnection() as HttpURLConnection).apply {
                requestMethod = request.method
                connectTimeout = 15_000
                readTimeout = 20_000
                instanceFollowRedirects = false
                request.headers.forEach { (name, value) -> setRequestProperty(name, value) }
                if (request.body != null) doOutput = true
            }
            try {
                request.body?.let { body ->
                    connection.outputStream.use { stream ->
                        stream.write(body.toByteArray(StandardCharsets.UTF_8))
                    }
                }
                val status = connection.responseCode
                val stream = if (status in 200..299) connection.inputStream else connection.errorStream
                val body = stream?.bufferedReader(StandardCharsets.UTF_8)?.use { it.readText() }.orEmpty()
                val headers = connection.headerFields
                    .filterKeys { it != null }
                    .mapKeys { it.key!! }
                    .mapValues { it.value.joinToString(",") }
                HttpResponse(status, headers, body)
            } finally {
                connection.disconnect()
            }
        }
}
