package com.evyan.kuro.somtoday

data class HttpRequest(
    val method: String,
    val url: String,
    val headers: Map<String, String> = emptyMap(),
    val body: String? = null,
)

data class HttpResponse(
    val statusCode: Int,
    val headers: Map<String, String>,
    val body: String,
)

fun interface SomtodayTransport {
    suspend fun execute(request: HttpRequest): HttpResponse
}

interface SomtodayTokenProvider {
    suspend fun accessToken(forceRefresh: Boolean = false): String
}
