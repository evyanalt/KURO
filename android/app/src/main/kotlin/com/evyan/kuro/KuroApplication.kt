package com.evyan.kuro

import android.app.Application
import androidx.work.Configuration
import com.evyan.kuro.androiddata.AndroidSnapshotStore
import com.evyan.kuro.androiddata.EncryptedSomtodayCredentialStore
import com.evyan.kuro.androiddata.KuroRepository
import com.evyan.kuro.somtoday.AndroidHttpTransport
import com.evyan.kuro.somtoday.SomtodayApi
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

class KuroApplication : Application(), Configuration.Provider {
    val applicationScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    lateinit var credentials: EncryptedSomtodayCredentialStore
        private set
    lateinit var snapshots: AndroidSnapshotStore
        private set
    lateinit var auth: SomtodayAuthManager
        private set
    lateinit var repository: KuroRepository
        private set

    override fun onCreate() {
        super.onCreate()
        credentials = EncryptedSomtodayCredentialStore(this)
        snapshots = AndroidSnapshotStore(this)
        auth = SomtodayAuthManager(this, credentials)
        repository = KuroRepository(
            credentialStore = credentials,
            snapshotStore = snapshots,
            apiFactory = { accountId ->
                val credential = credentials.read(accountId)
                credential?.let {
                    SomtodayApi(
                        transport = AndroidHttpTransport(),
                        tokens = auth,
                        accountId = accountId,
                        apiBaseUrl = it.apiBaseUrl,
                    )
                }
            },
        )
        KuroRefreshScheduler.schedule(this)
    }

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder().build()

    fun somtodayApi(accountId: String): SomtodayApi? {
        val credential = credentials.read(accountId) ?: return null
        return SomtodayApi(
            transport = AndroidHttpTransport(),
            tokens = auth,
            accountId = accountId,
            apiBaseUrl = credential.apiBaseUrl,
        )
    }
}
