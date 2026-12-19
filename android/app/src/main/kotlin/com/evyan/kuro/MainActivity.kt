package com.evyan.kuro

import android.content.Intent
import android.os.Bundle
import com.evyan.kuro.nativebridge.SomtodayBridgePlugin
import com.evyan.kuro.nativebridge.ZermeloBridgePlugin
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(SomtodayBridgePlugin::class.java)
        registerPlugin(ZermeloBridgePlugin::class.java)
        super.onCreate(savedInstanceState)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        bridge?.webView?.post {
            bridge?.webView?.evaluateJavascript(
                "window.dispatchEvent(new Event('kuro-native-return'))",
                null,
            )
        }
    }

    companion object {
        const val EXTRA_LOGIN_ERROR = "com.evyan.kuro.extra.LOGIN_ERROR"
    }
}
