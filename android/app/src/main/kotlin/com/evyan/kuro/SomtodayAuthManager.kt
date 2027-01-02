package com.evyan.kuro

import android.app.Activity
import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import com.evyan.kuro.androiddata.EncryptedSomtodayCredentialStore
import com.evyan.kuro.androiddata.PendingSomtodayLogin
import com.evyan.kuro.androiddata.PendingSomtodayLoginStore
import com.evyan.kuro.androiddata.StoredSomtodayCredential
import com.evyan.kuro.androiddata.WearAccountSync
import com.evyan.kuro.somtoday.SomtodayTokenProvider
import com.evyan.kuro.somtoday.validateApiBase
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.suspendCancellableCoroutine
import net.openid.appauth.AuthorizationException
import net.openid.appauth.AuthorizationRequest
import net.openid.appauth.AuthorizationResponse
import net.openid.appauth.AuthorizationService
import net.openid.appauth.AuthorizationServiceConfiguration
import net.openid.appauth.GrantTypeValues
import net.openid.appauth.ResponseTypeValues
import net.openid.appauth.TokenRequest
import net.openid.appauth.TokenResponse
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

class SomtodayAuthManager(
    private val application: KuroApplication,
    private val credentialStore: EncryptedSomtodayCredentialStore,
) : SomtodayTokenProvider {
    private val pendingStore = PendingSomtodayLoginStore(application)
    private val refreshMutex = Mutex()
    private val authorizationService = AuthorizationService(application)
    @Volatile
    private var memoryAccessToken: String? = null
    @Volatile
    private var memoryAccessTokenExpiresAt = 0L

    fun startAuthorization(activity: Activity, tenantUuid: String, schoolName: String) {
        require(tenantUuid.isNotBlank()) { "Select a Somtoday school first." }
        val state = SomtodayOAuthSecurity.newState()
        val verifier = SomtodayOAuthSecurity.newCodeVerifier()
        val challenge = SomtodayOAuthSecurity.codeChallenge(verifier)
        val redirectUri = REDIRECT_URI
        val attempt = PendingSomtodayLogin(
            state = state,
            tenantUuid = tenantUuid,
            schoolName = schoolName,
            createdAt = System.currentTimeMillis(),
            redirectUri = redirectUri.toString(),
        )
        pendingStore.write(attempt)

        val request = AuthorizationRequest.Builder(
            AUTH_CONFIGURATION,
            CLIENT_ID,
            ResponseTypeValues.CODE,
            redirectUri,
        )
            .setScope("openid")
            .setState(state)
            .setCodeVerifier(verifier, challenge, SomtodayOAuthSecurity.CODE_CHALLENGE_METHOD)
            .setAdditionalParameters(
                mapOf(
                    "tenant_uuid" to tenantUuid,
                    "session" to "no_session",
                ),
            )
            .build()

        val callbackIntent = Intent(activity, SomtodayCallbackActivity::class.java)
        val callback = PendingIntent.getActivity(
            activity,
            AUTH_CALLBACK_REQUEST,
            callbackIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
        )
        authorizationService.performAuthorizationRequest(request, callback)
    }

    suspend fun handleCallback(intent: Intent): String {
        var stage = "callback_validation"
        return try {
            stage = "login_attempt"
            val attempt = pendingStore.consume()
                ?: throw SomtodayLoginFailure("login_attempt", "expired")
            stage = "authorization"
            val callbackError = AuthorizationException.fromIntent(intent)
            if (callbackError != null) {
                throw SomtodayLoginFailure.fromAuthorizationException("authorization", callbackError)
            }
            stage = "callback_validation"
            val response = AuthorizationResponse.fromIntent(intent)
                ?: throw SomtodayLoginFailure("callback_validation", "response_missing")
            val callbackUri = intent.data
            val callbackValidationError = callbackUri?.let(::validateCallbackUri)
            if (callbackValidationError != null) {
                throw SomtodayLoginFailure("callback_validation", callbackValidationError)
            }
            val issuer = callbackUri?.getQueryParameters("iss")?.singleOrNull()
                ?: response.additionalParameters["iss"]
            if (issuer != null && issuer != "https://somtoday.nl") {
                throw SomtodayLoginFailure("callback_validation", "issuer")
            }
            if (response.request.redirectUri.toString() != attempt.redirectUri) {
                throw SomtodayLoginFailure("callback_validation", "request_redirect_mismatch")
            }
            val callbackState = response.state
                ?: throw SomtodayLoginFailure("callback_validation", "state_missing")
            if (!SomtodayOAuthSecurity.stateMatches(attempt.state, callbackState)) {
                throw SomtodayLoginFailure("callback_validation", "state_mismatch")
            }
            if (response.authorizationCode == null) {
                throw SomtodayLoginFailure("callback_validation", "code_missing")
            }
            if (response.request.codeVerifier == null) {
                throw SomtodayLoginFailure("callback_validation", "pkce_verifier_missing")
            }
            val tokenRequest = response.createTokenExchangeRequest(
                mapOf(
                    "tenant_uuid" to attempt.tenantUuid,
                    "session" to "no_session",
                ),
            )
            stage = "token_exchange"
            val tokenResponse = try {
                performTokenRequest(tokenRequest)
            } catch (error: AuthorizationException) {
                throw SomtodayLoginFailure.fromAuthorizationException("token_exchange", error)
            }
            stage = "credential_storage"
            try {
                saveTokenResponse(attempt, tokenResponse, null)
            } catch (error: Exception) {
                throw SomtodayLoginFailure("credential_storage", "storage_failed", error)
            }
        } catch (error: SomtodayLoginFailure) {
            throw error
        } catch (error: kotlinx.coroutines.CancellationException) {
            throw error
        } catch (error: Exception) {
            throw SomtodayLoginFailure(
                stage,
                if (stage == "callback_validation") "validation_failed" else "unexpected",
                error,
            )
        } finally {
            authorizationService.dispose()
        }
    }

    override suspend fun accessToken(forceRefresh: Boolean): String = refreshMutex.withLock {
        val now = System.currentTimeMillis()
        if (!forceRefresh && memoryAccessToken != null && memoryAccessTokenExpiresAt - 60_000 > now) {
            return@withLock memoryAccessToken!!
        }
        val stored = credentialStore.read()
            ?: throw IllegalStateException("Somtoday is not connected.")
        val request = TokenRequest.Builder(
            AUTH_CONFIGURATION,
            CLIENT_ID,
        )
            .setGrantType(GrantTypeValues.REFRESH_TOKEN)
            .setRefreshToken(stored.refreshToken)
            .setScope("openid")
            .build()
        try {
            val refreshed = performTokenRequest(request)
            saveTokenResponse(
                PendingSomtodayLogin(
                    state = "",
                    tenantUuid = stored.tenantUuid,
                    schoolName = stored.schoolName,
                    createdAt = now,
                    redirectUri = REDIRECT_URI.toString(),
                ),
                refreshed,
                stored,
            )
        } catch (error: Exception) {
            val authError = error as? AuthorizationException
            if (authError?.error == "invalid_grant") {
                logout()
            }
            throw error
        }
        memoryAccessToken!!
    }

    private suspend fun performTokenRequest(request: TokenRequest): TokenResponse =
        suspendCancellableCoroutine { continuation ->
            val service = AuthorizationService(application)
            continuation.invokeOnCancellation { service.dispose() }
            service.performTokenRequest(request) { response, exception ->
                service.dispose()
                when {
                    response != null && continuation.isActive -> continuation.resume(response)
                    exception != null && continuation.isActive -> continuation.resumeWithException(exception)
                    response == null && exception == null && continuation.isActive -> continuation.resumeWithException(
                        IllegalStateException("Somtoday token request returned no result."),
                    )
                    else -> Unit
                }
            }
        }

    private fun saveTokenResponse(
        attempt: PendingSomtodayLogin,
        response: TokenResponse,
        previous: StoredSomtodayCredential?,
    ): String {
        val accessToken = response.accessToken
            ?: throw IllegalStateException("Somtoday returned no access token.")
        val refreshToken = response.refreshToken ?: previous?.refreshToken
            ?: throw IllegalStateException("Somtoday returned no refresh token.")
        val apiBase = response.additionalParameters["somtoday_api_url"] as? String
            ?: previous?.apiBaseUrl
            ?: "https://api.somtoday.nl"
        val safeApiBase = validateApiBase(apiBase)
        val accountId = "somtoday:${attempt.tenantUuid}"
        val storedCredential = StoredSomtodayCredential(
            accountId = accountId,
            tenantUuid = attempt.tenantUuid,
            schoolName = attempt.schoolName,
            refreshToken = refreshToken,
            apiBaseUrl = safeApiBase,
        )
        credentialStore.save(storedCredential)
        WearAccountSync.publish(application, storedCredential)
        memoryAccessToken = accessToken
        memoryAccessTokenExpiresAt = response.accessTokenExpirationTime ?: System.currentTimeMillis() + 3_600_000
        return accountId
    }

    fun logout() {
        credentialStore.clear()
        WearAccountSync.disconnect(application)
        pendingStore.clear()
        memoryAccessToken = null
        memoryAccessTokenExpiresAt = 0L
    }

    private fun validateCallbackUri(uri: Uri): String? {
        if (!SomtodayOAuthSecurity.isAllowedCallbackUri(uri.toString())) {
            return "redirect_uri"
        }
        val allowedParameters = setOf("code", "state", "error", "error_description", "iss", "session_state")
        if (!uri.queryParameterNames.all(allowedParameters::contains)) {
            return "callback_parameters"
        }
        if (!uri.queryParameterNames.all { uri.getQueryParameters(it).size == 1 }) {
            return "duplicate_parameter"
        }
        return null
    }

    companion object {
        const val CLIENT_ID = "somtoday-leerling-native"
        private const val AUTH_CALLBACK_REQUEST = 9107
        val REDIRECT_URI: Uri = Uri.parse("somtoday://nl.topicus.somtoday.leerling/oauth/callback")
        val AUTH_CONFIGURATION = AuthorizationServiceConfiguration(
            Uri.parse("https://inloggen.somtoday.nl/oauth2/authorize"),
            Uri.parse("https://inloggen.somtoday.nl/oauth2/token"),
        )
    }
}
