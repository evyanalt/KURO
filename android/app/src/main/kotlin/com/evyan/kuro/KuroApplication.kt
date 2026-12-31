package com.evyan.kuro

import android.app.Application
import androidx.work.Configuration
import com.evyan.kuro.androiddata.AndroidSnapshotStore
import com.evyan.kuro.androiddata.EncryptedSomtodayCredentialStore
import com.evyan.kuro.androiddata.EncryptedZermeloCredentialStore
import com.evyan.kuro.androiddata.KuroRepository
import com.evyan.kuro.androiddata.ZermeloApi
import com.evyan.kuro.androiddata.ZermeloRepository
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
    lateinit var zermeloCredentials: EncryptedZermeloCredentialStore
        private set
    lateinit var zermeloApi: ZermeloApi
        private set
    lateinit var zermeloRepository: ZermeloRepository
        private set

    override fun onCreate() {
        super.onCreate()
        credentials = EncryptedSomtodayCredentialStore(this)
        zermeloCredentials = EncryptedZermeloCredentialStore(this)
        snapshots = AndroidSnapshotStore(this)
        zermeloApi = ZermeloApi(zermeloCredentials)
        zermeloRepository = ZermeloRepository(zermeloCredentials, snapshots, zermeloApi)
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
                        includeServerErrorDetails =
                            applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0,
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
            includeServerErrorDetails =
                applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0,
        )
    }
}
