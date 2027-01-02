package com.evyan.kuro

import android.content.Intent
import android.os.Bundle
import android.util.Log
import com.evyan.kuro.androiddata.WearAccountSync
import com.evyan.kuro.nativebridge.SomtodayBridgePlugin
import com.evyan.kuro.nativebridge.SystemThemePlugin
import com.evyan.kuro.nativebridge.ZermeloBridgePlugin
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(SomtodayBridgePlugin::class.java)
        registerPlugin(SystemThemePlugin::class.java)
        registerPlugin(ZermeloBridgePlugin::class.java)
        super.onCreate(savedInstanceState)
    }

    override fun onResume() {
        super.onResume()
        WearAccountSync.publishSavedTheme(this)
        val kuro = application as KuroApplication
        val credential = kuro.credentials.read()
        if (credential == null) {
            Log.i(TAG, "Skipping Wear sync because Somtoday is not connected on the phone.")
        } else {
            WearAccountSync.publish(this, credential)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.action == ACTION_OPEN_SCHEDULE) {
            bridge?.webView?.post {
                bridge?.webView?.evaluateJavascript(
                    "window.dispatchEvent(new Event('kuro-widget-open'))",
                    null,
                )
            }
        }
        bridge?.webView?.post {
            bridge?.webView?.evaluateJavascript(
                "window.dispatchEvent(new Event('kuro-native-return'))",
                null,
            )
        }
    }

    companion object {
        private const val TAG = "KURO-Wear"
        const val EXTRA_LOGIN_ERROR = "com.evyan.kuro.extra.LOGIN_ERROR"
        const val ACTION_OPEN_SCHEDULE = "com.evyan.kuro.action.OPEN_SCHEDULE"
        const val EXTRA_WIDGET_ROUTE = "com.evyan.kuro.extra.WIDGET_ROUTE"
    }
}
