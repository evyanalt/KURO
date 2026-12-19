package com.evyan.kuro

import android.app.Application
import android.app.Activity
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.evyan.kuro.KuroApplication
import com.evyan.kuro.androiddata.DataFreshness
import com.evyan.kuro.androiddata.ResourceState
import com.evyan.kuro.androiddata.RefreshResult
import com.evyan.kuro.core.HomeworkSnapshot
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException
import kotlinx.datetime.Clock
import kotlinx.datetime.DatePeriod
import kotlinx.datetime.TimeZone
import kotlinx.datetime.plus
import kotlinx.datetime.todayIn

data class NativeScheduleState(
    val tenantUuidInput: String = "",
    val schoolNameInput: String = "",
    val accountId: String? = null,
    val schoolName: String? = null,
    val timetable: ResourceState<TimetableSnapshot> =
        ResourceState(null, DataFreshness.unavailable),
    val homework: ResourceState<HomeworkSnapshot> =
        ResourceState(null, DataFreshness.unavailable),
    val isRefreshing: Boolean = false,
    val message: String? = null,
)

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val kuro = application as KuroApplication
    private val mutableState = MutableStateFlow(NativeScheduleState())
    val state: StateFlow<NativeScheduleState> = mutableState.asStateFlow()
    private var loadedAccountId: String? = null

    fun updateTenantUuid(value: String) {
        mutableState.value = mutableState.value.copy(tenantUuidInput = value.trim())
    }

    fun updateSchoolName(value: String) {
        mutableState.value = mutableState.value.copy(schoolNameInput = value)
    }

    fun connect(activity: Activity) {
        val current = mutableState.value
        try {
            kuro.auth.startAuthorization(
                activity = activity,
                tenantUuid = current.tenantUuidInput.trim(),
                schoolName = current.schoolNameInput.trim().ifBlank { "Somtoday school" },
            )
            mutableState.value = current.copy(message = null)
        } catch (_: IllegalArgumentException) {
            mutableState.value = current.copy(message = "Vul een geldige school-UUID in.")
        } catch (_: Exception) {
            mutableState.value = current.copy(message = "Somtoday kan nu niet worden geopend.")
        }
    }

    fun setMessage(message: String?) {
        mutableState.value = mutableState.value.copy(message = message)
    }

    fun refreshIfNeeded() {
        val credential = try {
            kuro.credentials.read()
        } catch (_: IllegalStateException) {
            mutableState.value = mutableState.value.copy(
                isRefreshing = false,
                message = "Beveiligde accountgegevens zijn niet leesbaar. Verbind Somtoday opnieuw.",
            )
            return
        }
        if (credential == null) {
            loadedAccountId = null
            mutableState.value = mutableState.value.copy(
                accountId = null,
                schoolName = null,
                timetable = ResourceState(null, DataFreshness.unavailable),
                homework = ResourceState(null, DataFreshness.unavailable),
                isRefreshing = false,
            )
            return
        }
        val accountChanged = loadedAccountId != credential.accountId
        if (accountChanged) {
            loadedAccountId = credential.accountId
            mutableState.value = mutableState.value.copy(
                accountId = credential.accountId,
                schoolName = credential.schoolName,
                timetable = kuro.repository.cachedTimetable(credential.accountId),
                homework = kuro.repository.cachedHomework(credential.accountId),
            )
        }
        if (accountChanged && mutableState.value.timetable.data == null) refresh()
    }

    fun refresh() {
        val accountId = try {
            kuro.credentials.read()?.accountId
        } catch (_: IllegalStateException) {
            mutableState.value = mutableState.value.copy(
                isRefreshing = false,
                message = "Beveiligde accountgegevens zijn niet leesbaar. Verbind Somtoday opnieuw.",
            )
            return
        } ?: return
        if (mutableState.value.isRefreshing) return
        mutableState.value = mutableState.value.copy(
            isRefreshing = true,
            timetable = kuro.repository.cachedTimetable(accountId),
            homework = kuro.repository.cachedHomework(accountId),
            message = null,
        )
        viewModelScope.launch {
            val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
            val end = today.plus(DatePeriod(days = 21))
            val result = try {
                kuro.repository.refresh(accountId, today, end)
            } catch (error: CancellationException) {
                throw error
            } catch (_: Exception) {
                RefreshResult(
                    timetable = kuro.repository.cachedTimetable(accountId).let {
                        if (it.data == null) it.copy(error = "Timetable synchroniseren is mislukt.")
                        else it.copy(error = "Vernieuwen mislukt; opgeslagen rooster wordt getoond.")
                    },
                    homework = kuro.repository.cachedHomework(accountId).let {
                        if (it.data == null) it.copy(error = "Huiswerk synchroniseren is mislukt.")
                        else it.copy(error = "Vernieuwen mislukt; opgeslagen huiswerk wordt getoond.")
                    },
                    timetableUpdated = false,
                    homeworkUpdated = false,
                )
            }
            mutableState.value = mutableState.value.copy(
                timetable = result.timetable,
                homework = result.homework,
                isRefreshing = false,
            )
        }
    }

    fun disconnect() {
        val accountId = mutableState.value.accountId
        kuro.auth.logout()
        if (accountId != null) kuro.snapshots.clearAccount(accountId)
        loadedAccountId = null
        mutableState.value = NativeScheduleState()
    }
}
