package com.evyan.kuro

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import com.evyan.kuro.core.ProviderId
import com.evyan.kuro.widget.ScheduleWidgetUpdater
import com.evyan.kuro.widget.WidgetSchedulePreferences
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

class SomtodayCallbackActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycleScope.launch {
            val result = try {
                (application as KuroApplication).auth.handleCallback(intent)
                WidgetSchedulePreferences.setActiveProvider(this@SomtodayCallbackActivity, ProviderId.somtoday)
                ScheduleWidgetUpdater.updateAll(this@SomtodayCallbackActivity)
                null
            } catch (error: CancellationException) {
                throw error
            } catch (error: SomtodayLoginFailure) {
                error.userMessage()
            } catch (_: Exception) {
                "Somtoday-login mislukt tijdens callbackverwerking (code: unexpected)."
            }
            val main = Intent(this@SomtodayCallbackActivity, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            if (result != null) main.putExtra(MainActivity.EXTRA_LOGIN_ERROR, result)
            startActivity(main)
            finish()
        }
    }
}
