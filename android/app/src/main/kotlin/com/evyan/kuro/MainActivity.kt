package com.evyan.kuro

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModelProvider
import com.evyan.kuro.androiddata.DataFreshness
import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime

class MainActivity : ComponentActivity() {
    private lateinit var viewModel: MainViewModel

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        viewModel = ViewModelProvider(this)[MainViewModel::class.java]
        intent.getStringExtra(EXTRA_LOGIN_ERROR)?.let(viewModel::setMessage)
        setContent {
            MaterialTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background,
                ) {
                    val state by viewModel.state.collectAsState()
                    ScheduleScreen(
                        state = state,
                        onTenantChange = viewModel::updateTenantUuid,
                        onSchoolNameChange = viewModel::updateSchoolName,
                        onConnect = { viewModel.connect(this) },
                        onRefresh = viewModel::refresh,
                        onDisconnect = viewModel::disconnect,
                    )
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (::viewModel.isInitialized) viewModel.refreshIfNeeded()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        intent.getStringExtra(EXTRA_LOGIN_ERROR)?.let(viewModel::setMessage)
    }

    companion object {
        const val EXTRA_LOGIN_ERROR = "com.evyan.kuro.extra.LOGIN_ERROR"
    }
}

@Composable
private fun ScheduleScreen(
    state: NativeScheduleState,
    onTenantChange: (String) -> Unit,
    onSchoolNameChange: (String) -> Unit,
    onConnect: () -> Unit,
    onRefresh: () -> Unit,
    onDisconnect: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("KURO", style = MaterialTheme.typography.headlineLarge)
        if (state.accountId == null) {
            Text("Koppel je Somtoday-account om je rooster en huiswerk te bekijken.")
            OutlinedTextField(
                value = state.schoolNameInput,
                onValueChange = onSchoolNameChange,
                label = { Text("Schoolnaam") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            OutlinedTextField(
                value = state.tenantUuidInput,
                onValueChange = onTenantChange,
                label = { Text("School-UUID") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            Text(
                "De schooldirectory is nog niet gekoppeld; gebruik de tenant-UUID die je school verstrekt.",
                style = MaterialTheme.typography.bodySmall,
            )
            Text(
                "Experimenteel: de Somtoday-redirect en accountverbinding zijn nog niet end-to-end geverifieerd.",
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodySmall,
            )
            Button(onClick = onConnect, modifier = Modifier.fillMaxWidth()) {
                Text("Verbind met Somtoday")
            }
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column {
                    Text(state.schoolName.orEmpty(), style = MaterialTheme.typography.titleLarge)
                    Text(freshnessLabel(state.timetable.freshness))
                }
                if (state.isRefreshing) {
                    CircularProgressIndicator()
                } else {
                    OutlinedButton(onClick = onRefresh) { Text("Vernieuwen") }
                }
            }
            state.timetable.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            val timetable = state.timetable.data
            if (timetable != null) {
                TimetableContent(timetable)
            } else {
                Text(state.timetable.error ?: "Er is nog geen rooster opgeslagen.")
            }

            Spacer(Modifier.height(8.dp))
            Text("Huiswerk", style = MaterialTheme.typography.headlineSmall)
            Text(freshnessLabel(state.homework.freshness))
            state.homework.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            val homework = state.homework.data
            if (homework == null) {
                Text(state.homework.error ?: "Er is nog geen huiswerk opgeslagen.")
            } else if (homework.assignments.isEmpty()) {
                Text("Geen huiswerk gevonden voor deze periode.")
            } else {
                homework.assignments.forEach { assignment ->
                    Card(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(14.dp)) {
                            Text(assignment.title, style = MaterialTheme.typography.titleMedium)
                            assignment.subject?.let { Text(it) }
                            assignment.dueAt?.let { Text("Inleveren: $it") }
                            assignment.completed?.let {
                                Text(if (it) "Afgerond" else "Nog te doen")
                            }
                            assignment.description?.takeIf(String::isNotBlank)?.let { Text(it) }
                        }
                    }
                }
            }
            OutlinedButton(onClick = onDisconnect, modifier = Modifier.fillMaxWidth()) {
                Text("Account ontkoppelen")
            }
        }
        state.message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
}

@Composable
private fun TimetableContent(snapshot: TimetableSnapshot) {
    if (snapshot.days.all { it.lessons.isEmpty() }) {
        Text("Geen lessen gevonden voor deze periode.")
        return
    }
    snapshot.days.filter { it.lessons.isNotEmpty() }.forEach { day ->
        Text(day.date.toString(), style = MaterialTheme.typography.titleMedium)
        day.lessons.forEach { lesson -> LessonCard(lesson, snapshot.timezone) }
    }
}

@Composable
private fun LessonCard(lesson: Lesson, timezone: String) {
    val start = lesson.startAt.toLocalDateTime(TimeZone.of(timezone)).time.toString().take(5)
    val end = lesson.endAt.toLocalDateTime(TimeZone.of(timezone)).time.toString().take(5)
    val subject = lesson.subject ?: lesson.subjects.orEmpty().joinToString().ifBlank { "Les" }
    val teachers = (listOfNotNull(lesson.teacher) + lesson.teachers.orEmpty()).distinct()
    val rooms = (listOfNotNull(lesson.room) + lesson.rooms.orEmpty()).distinct()
    val label = when (lesson.status) {
        LessonStatus.cancelled -> "Geannuleerd"
        LessonStatus.changed, LessonStatus.moved, LessonStatus.added -> "Gewijzigd"
        LessonStatus.scheduled -> null
    }
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp)) {
            Text(
                "$start–$end  $subject",
                style = MaterialTheme.typography.titleMedium,
            )
            teachers.takeIf { it.isNotEmpty() }?.let { Text("Docent: ${it.joinToString()}") }
            rooms.takeIf { it.isNotEmpty() }?.let { Text("Lokaal: ${it.joinToString()}") }
            lesson.groups?.takeIf { it.isNotEmpty() }?.let { Text("Groep: ${it.joinToString()}") }
            lesson.note?.takeIf(String::isNotBlank)?.let { Text(it) }
            label?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        }
    }
}

private fun freshnessLabel(freshness: DataFreshness): String = when (freshness) {
    DataFreshness.fresh -> "Zojuist bijgewerkt"
    DataFreshness.cached -> "Opgeslagen gegevens (mogelijk verouderd)"
    DataFreshness.unavailable -> "Nog geen gegevens beschikbaar"
}
