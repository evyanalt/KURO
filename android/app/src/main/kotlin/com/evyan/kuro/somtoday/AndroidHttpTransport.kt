package com.evyan.kuro.somtoday

import com.evyan.kuro.somtoday.HttpRequest
import com.evyan.kuro.somtoday.HttpResponse
import com.evyan.kuro.somtoday.SomtodayTransport
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL

class AndroidHttpTransport : SomtodayTransport {
    override suspend fun execute(request: HttpRequest): HttpResponse =
        withContext(Dispatchers.IO) {
            val connection = (URL(request.url).openConnection() as HttpURLConnection).apply {
                requestMethod = request.method
                connectTimeout = 15_000
                readTimeout = 20_000
                instanceFollowRedirects = false
                request.headers.forEach { (name, value) -> setRequestProperty(name, value) }
                request.body?.let {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
                }
            }
            try {
                request.body?.let { body ->
                    connection.outputStream.use { stream ->
                        stream.write(body.toByteArray(Charsets.UTF_8))
                    }
                }
                val status = connection.responseCode
                val stream = if (status in 200..299) connection.inputStream else connection.errorStream
                val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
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
