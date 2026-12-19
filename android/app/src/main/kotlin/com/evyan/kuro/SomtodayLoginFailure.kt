package com.evyan.kuro

import net.openid.appauth.AuthorizationException

internal class SomtodayLoginFailure(
    val stage: String,
    val safeCode: String,
    cause: Throwable? = null,
) : Exception("Somtoday login failed at $stage ($safeCode).", cause) {
    fun userMessage(): String = when (stage) {
        "login_attempt" ->
            "Somtoday-login mislukt: de aanmeldpoging is verlopen. Probeer het opnieuw."
        "authorization" ->
            "Somtoday-login geweigerd${safeCodeSuffix()}. Controleer of je account toegang heeft."
        "callback_validation" -> when (safeCode) {
            "redirect_uri" ->
                "Somtoday-login mislukt: Somtoday stuurde je terug naar een onbekend callback-adres (code: redirect_uri)."
            "state_missing", "state_mismatch" ->
                "Somtoday-login mislukt: de beveiligingscontrole van de aanmeldsessie kwam niet overeen (code: $safeCode)."
            "issuer" ->
                "Somtoday-login mislukt: de afzender van de terugkeer kon niet worden bevestigd (code: issuer)."
            else ->
                "Somtoday-login mislukt: de terugkeer uit Somtoday kon niet veilig worden gevalideerd${safeCodeSuffix()}."
        }
        "token_exchange" ->
            "Somtoday-login mislukt bij het afronden van de aanmelding${safeCodeSuffix()}."
        "credential_storage" ->
            "Somtoday-login mislukt bij het veilig opslaan van de accountgegevens."
        else ->
            "Somtoday-login mislukt tijdens callbackverwerking${safeCodeSuffix()}."
    }

    private fun safeCodeSuffix(): String =
        if (safeCode == "unknown") "" else " (code: $safeCode)"

    companion object {
        fun fromAuthorizationException(stage: String, error: AuthorizationException) =
            SomtodayLoginFailure(stage, SomtodayOAuthSecurity.safeDiagnosticCode(error.error), error)
    }
}
