package com.evyan.kuro.wear

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.material3.CompactButton
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.dynamicColorScheme
import com.evyan.kuro.core.Lesson
import com.evyan.kuro.core.LessonStatus
import com.evyan.kuro.core.ScheduleDay
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.datetime.Clock
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.todayIn
import kotlinx.datetime.toLocalDateTime

class MainActivity : ComponentActivity() {
    private lateinit var repository: WearScheduleRepository
    private lateinit var themeStore: WearThemeStore
    private lateinit var notificationSettingsStore: WearNotificationSettingsStore
    private var snapshot by mutableStateOf<TimetableSnapshot?>(null)
    private var wearTheme by mutableStateOf<WearThemeColors?>(null)
    private var selectedTheme by mutableStateOf(WearThemeOption.phone)
    private var notificationSettings by mutableStateOf(WearNotificationSettings())
    private var notificationsAllowed by mutableStateOf(false)
    private var notificationPermissionRequestable by mutableStateOf(false)
    private var showSettings by mutableStateOf(false)
    private var isRefreshing by mutableStateOf(false)
    private var refreshError by mutableStateOf<String?>(null)
    private var hasSyncedThisLaunch by mutableStateOf(false)
    private val notificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            notificationsAllowed = WearLessonNotifications.isAllowed(this)
            notificationPermissionRequestable = canRequestNotificationPermission()
            if (granted && notificationsAllowed) {
                updateNotificationSettings(notificationSettings.copy(lessonRemindersEnabled = true))
            }
        }
    private val themeListener = android.content.SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (key == WearThemeStore.PALETTE_KEY) wearTheme = themeStore.read()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        repository = WearScheduleRepository(applicationContext)
        themeStore = WearThemeStore(applicationContext)
        notificationSettingsStore = WearNotificationSettingsStore(applicationContext)
        wearTheme = themeStore.read()
        selectedTheme = themeStore.selectedOption()
        notificationSettings = notificationSettingsStore.read()
        notificationsAllowed = WearLessonNotifications.isAllowed(this)
        notificationPermissionRequestable = canRequestNotificationPermission()
        snapshot = repository.cachedTimetable()
        setContent {
            val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
            val now = Clock.System.now()
            val upcomingDays = snapshot?.days?.filter { it.date >= today }.orEmpty()
            val nextLesson = findNextLesson(upcomingDays, now)
            val palette = selectedTheme.colors(wearTheme)
            val primary = palette.primary.toComposeColor()
            val onPrimary = palette.onPrimary.toComposeColor()
            val secondary = palette.secondary.toComposeColor()
            val tertiary = palette.tertiary.toComposeColor()

            MaterialTheme {
                val colorScheme = (dynamicColorScheme(applicationContext) ?: MaterialTheme.colorScheme).copy(
                    primary = primary,
                    primaryDim = primary,
                    primaryContainer = SurfaceVariant,
                    onPrimary = onPrimary,
                    secondary = secondary,
                    secondaryDim = secondary,
                    secondaryContainer = Surface,
                    onSecondary = Background,
                    onSecondaryContainer = TextPrimary,
                    tertiary = tertiary,
                    tertiaryDim = tertiary,
                    tertiaryContainer = SurfaceVariant,
                    onTertiary = Background,
                    onTertiaryContainer = TextPrimary,
                    surfaceContainerLow = Surface,
                    surfaceContainer = SurfaceVariant,
                    surfaceContainerHigh = SurfaceVariant,
                    onSurface = TextPrimary,
                    onSurfaceVariant = TextSecondary,
                    outline = Outline,
                    outlineVariant = Outline,
                    background = Background,
                    onBackground = TextPrimary,
                    error = ErrorText,
                    errorDim = Color(0xFFB3261E),
                    errorContainer = ErrorSurface,
                    onError = Color(0xFF2E090B),
                    onErrorContainer = ErrorText,
                )
                MaterialTheme(colorScheme = colorScheme) {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(MaterialTheme.colorScheme.background)
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 16.dp, vertical = 18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Text(
                                "KURO",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                                fontWeight = FontWeight.Bold,
                            )
                            if (showSettings) {
                                Text(
                                    "Instellingen",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onBackground,
                                )
                                CompactButton(
                                    onClick = { showSettings = false },
                                ) {
                                    Text("Rooster")
                                }
                            } else {
                                Text(
                                    "Rooster",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onBackground,
                                )
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    CompactButton(
                                        onClick = ::refresh,
                                        enabled = !isRefreshing,
                                    ) {
                                        Text(if (isRefreshing) "Bezig…" else "Ververs")
                                    }
                                    CompactButton(onClick = { showSettings = true }) {
                                        Text("Instel.")
                                    }
                                }
                            }
                        }

                        if (showSettings) {
                            WearSettingsContent(
                                notificationSettings = notificationSettings,
                                notificationsAllowed = notificationsAllowed,
                                notificationPermissionRequestable = notificationPermissionRequestable,
                                selectedTheme = selectedTheme,
                                phoneTheme = wearTheme,
                                onToggleLessonReminders = ::toggleLessonReminders,
                                onSelectLeadTime = { minutes ->
                                    updateNotificationSettings(notificationSettings.copy(lessonLeadMinutes = minutes))
                                },
                                onRequestNotificationPermission = ::requestNotificationPermission,
                                onOpenNotificationSettings = ::openNotificationSettings,
                                onSelectTheme = ::selectTheme,
                                themeOptions = WearThemeOption.entries,
                            )
                        } else {
                            snapshot?.let { current ->
                                nextLesson?.let { (day, lesson) ->
                                    NextLessonCard(
                                        day = day,
                                        lesson = lesson,
                                        today = today,
                                        isInProgress = lesson.startAt <= now,
                                    )
                                }

                                SyncStatus(
                                    snapshot = current,
                                    isOnline = hasSyncedThisLaunch && refreshError == null,
                                )

                                refreshError?.let { ErrorMessage(it) }

                                if (upcomingDays.isEmpty()) {
                                    EmptySchedule("Geen lessen meer in je rooster.")
                                } else {
                                    upcomingDays.forEachIndexed { index, day ->
                                        DaySection(
                                            day = day,
                                            today = today,
                                            isFirst = index == 0,
                                        )
                                    }
                                }
                            } ?: EmptySchedule(
                                refreshError ?: "Open KURO op je telefoon om je rooster te koppelen.",
                            )
                        }
                    }
                }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        themeStore.addListener(themeListener)
        wearTheme = themeStore.read()
        selectedTheme = themeStore.selectedOption()
        notificationSettings = notificationSettingsStore.read()
        notificationsAllowed = WearLessonNotifications.isAllowed(this)
        notificationPermissionRequestable = canRequestNotificationPermission()
        WearReminderScheduler.scheduleNext(applicationContext)
    }

    override fun onStop() {
        themeStore.removeListener(themeListener)
        super.onStop()
    }

    private fun refresh() {
        isRefreshing = true
        refreshError = null
        lifecycleScope.launch {
            try {
                snapshot = repository.refresh()
                hasSyncedThisLaunch = true
                WearReminderScheduler.scheduleNext(applicationContext)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                refreshError = error.message ?: "Rooster ophalen is niet gelukt."
                snapshot = repository.cachedTimetable()
            } finally {
                isRefreshing = false
            }
        }
    }

    private fun toggleLessonReminders() {
        if (notificationSettings.lessonRemindersEnabled) {
            updateNotificationSettings(notificationSettings.copy(lessonRemindersEnabled = false))
        } else {
            requestNotificationPermission()
        }
    }

    private fun requestNotificationPermission() {
        notificationsAllowed = WearLessonNotifications.isAllowed(this)
        notificationPermissionRequestable = canRequestNotificationPermission()
        if (notificationsAllowed) {
            updateNotificationSettings(notificationSettings.copy(lessonRemindersEnabled = true))
        } else if (notificationPermissionRequestable) {
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            openNotificationSettings()
        }
    }

    private fun canRequestNotificationPermission(): Boolean =
        Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED

    private fun openNotificationSettings() {
        startActivity(
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, packageName),
        )
    }

    private fun updateNotificationSettings(settings: WearNotificationSettings) {
        notificationSettingsStore.save(settings)
        notificationSettings = settings
        WearReminderScheduler.scheduleNext(applicationContext)
    }

    private fun selectTheme(option: WearThemeOption) {
        themeStore.select(option)
        selectedTheme = option
        WearTilesUpdater.requestAll(applicationContext)
    }
}

@Composable
private fun WearSettingsContent(
    notificationSettings: WearNotificationSettings,
    notificationsAllowed: Boolean,
    notificationPermissionRequestable: Boolean,
    selectedTheme: WearThemeOption,
    phoneTheme: WearThemeColors?,
    onToggleLessonReminders: () -> Unit,
    onSelectLeadTime: (Int) -> Unit,
    onRequestNotificationPermission: () -> Unit,
    onOpenNotificationSettings: () -> Unit,
    onSelectTheme: (WearThemeOption) -> Unit,
    themeOptions: List<WearThemeOption>,
) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            "MELDINGEN",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.primary,
            fontWeight = FontWeight.Bold,
        )
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                "Lesherinneringen",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface,
            )
            CompactButton(onClick = onToggleLessonReminders) {
                Text(if (notificationSettings.lessonRemindersEnabled) "Uitschakelen" else "Inschakelen")
            }
        }
        Text(
            if (notificationsAllowed) {
                "Melding ${notificationSettings.lessonLeadMinutes} min vóór elke les."
            } else {
                "Sta meldingen toe om lesherinneringen te ontvangen."
            },
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        if (!notificationsAllowed) {
            CompactButton(
                onClick = if (notificationPermissionRequestable) {
                    onRequestNotificationPermission
                } else {
                    onOpenNotificationSettings
                },
            ) {
                Text("Meldingen toestaan")
            }
        }
        Text(
            "Vooraf waarschuwen",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        WearNotificationSettings.ALLOWED_LEAD_MINUTES.sorted().chunked(2).forEach { minutes ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            ) {
                minutes.forEach { leadMinutes ->
                    CompactButton(onClick = { onSelectLeadTime(leadMinutes) }) {
                        Text(
                            if (notificationSettings.lessonLeadMinutes == leadMinutes) {
                                "✓ ${leadMinutes}m"
                            } else {
                                "${leadMinutes}m"
                            },
                        )
                    }
                }
            }
        }

        Text(
            "KLEURTHEMA",
            modifier = Modifier.padding(top = 8.dp),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.primary,
            fontWeight = FontWeight.Bold,
        )
        Text(
            "Volg de telefoonkleuren of kies een accent.",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        themeOptions.forEach { option ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(SurfaceVariant)
                    .border(
                        1.dp,
                        if (option == selectedTheme) MaterialTheme.colorScheme.primary else Outline,
                        RoundedCornerShape(18.dp),
                    )
                    .padding(start = 12.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(12.dp)
                        .clip(CircleShape)
                        .background(option.colors(phoneTheme).primary.toComposeColor()),
                )
                Text(
                    option.label,
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                CompactButton(
                    onClick = { onSelectTheme(option) },
                    enabled = option != selectedTheme,
                ) {
                    Text(if (option == selectedTheme) "Actief" else "Kies")
                }
            }
        }
    }
}

@Composable
private fun NextLessonCard(
    day: ScheduleDay,
    lesson: Lesson,
    today: LocalDate,
    isInProgress: Boolean,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(SurfaceVariant)
            .border(1.dp, MaterialTheme.colorScheme.primary, RoundedCornerShape(20.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Text(
            if (isInProgress) "NU BEZIG" else "VOLGENDE LES",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.primary,
            fontWeight = FontWeight.Bold,
        )
        Text(
            "${day.date.weekdayLabel(today)} · ${lesson.startTime.clockLabel()}",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            lesson.locationLabel(),
            modifier = Modifier
                .clip(RoundedCornerShape(12.dp))
                .background(MaterialTheme.colorScheme.primary)
                .padding(horizontal = 10.dp, vertical = 5.dp),
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onPrimary,
            fontWeight = FontWeight.Bold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            lesson.subjectLabel(),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun SyncStatus(
    snapshot: TimetableSnapshot,
    isOnline: Boolean,
) {
    val fetchedAt = snapshot.fetchedAt.toLocalDateTime(TimeZone.currentSystemDefault())
    val time = "${fetchedAt.hour.toString().padStart(2, '0')}:${fetchedAt.minute.toString().padStart(2, '0')}"
    val label = if (isOnline) "Bijgewerkt · $time" else "Offline kopie · $time"

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(CircleShape)
            .background(Surface)
            .border(1.dp, Outline, CircleShape)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            modifier = Modifier
                .size(7.dp)
                .clip(CircleShape)
                .background(if (isOnline) MaterialTheme.colorScheme.tertiary else TextMuted),
        )
        Text(
            label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun DaySection(
    day: ScheduleDay,
    today: LocalDate,
    isFirst: Boolean,
) {
    Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = if (isFirst) 2.dp else 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    day.date.weekdayLabel(today),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    day.date.shortDateLabel(),
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground,
                )
            }
            Text(
                "${day.lessons.size} ${if (day.lessons.size == 1) "les" else "lessen"}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        if (day.lessons.isEmpty()) {
            EmptySchedule("Geen lessen gepland")
        } else {
            day.lessons.forEach { LessonCard(it) }
        }
    }
}

@Composable
private fun LessonCard(lesson: Lesson) {
    val subject = lesson.subjectLabel()
    val teacher = lesson.teacher ?: lesson.teachers?.firstOrNull()
    val details = listOfNotNull(
        lesson.period?.let { "${it}e uur" },
        teacher?.takeIf { it.isNotBlank() },
    ).joinToString(" · ")
    val statusLabel = lesson.status.label()
    val accent = when (lesson.status) {
        LessonStatus.scheduled -> MaterialTheme.colorScheme.primary
        LessonStatus.changed -> Color(0xFFFFD18B)
        LessonStatus.cancelled -> Color(0xFFFFB4AB)
        LessonStatus.added -> MaterialTheme.colorScheme.tertiary
        LessonStatus.moved -> Color(0xFF9DD0FF)
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(SurfaceVariant)
            .border(1.dp, Outline, RoundedCornerShape(18.dp))
            .padding(horizontal = 10.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(9.dp),
    ) {
        Column(
            modifier = Modifier.width(39.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                lesson.startTime.clockLabel(),
                style = MaterialTheme.typography.labelMedium,
                color = accent,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
            )
            Text(
                lesson.endTime.clockLabel(),
                style = MaterialTheme.typography.labelSmall,
                color = TextMuted,
                maxLines = 1,
            )
        }
        Box(
            modifier = Modifier
                .width(3.dp)
                .height(34.dp)
                .clip(CircleShape)
                .background(accent),
        )
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                subject,
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                lesson.locationLabel(),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (details.isNotBlank()) {
                Text(
                    details,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            } else if (statusLabel != null) {
                Text(
                    statusLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = accent,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
private fun EmptySchedule(message: String) {
    Text(
        message,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(SurfaceVariant)
            .border(1.dp, Outline, RoundedCornerShape(18.dp))
            .padding(horizontal = 14.dp, vertical = 12.dp),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

@Composable
private fun ErrorMessage(message: String) {
    Text(
        message,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(ErrorSurface)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        style = MaterialTheme.typography.bodySmall,
        color = ErrorText,
    )
}

private fun LocalDate.shortDateLabel(): String =
    "${dayOfMonth} ${dutchMonths[monthNumber - 1]}"

private fun String.clockLabel(): String = take(5).trimEnd(':')

private fun LessonStatus.label(): String? = when (this) {
    LessonStatus.scheduled -> null
    LessonStatus.changed -> "AANGEPAST"
    LessonStatus.cancelled -> "UITGEVALLEN"
    LessonStatus.added -> "EXTRA LES"
    LessonStatus.moved -> "VERPLAATST"
}

private fun String.toComposeColor(): Color =
    Color(android.graphics.Color.parseColor(this))

private val dutchMonths = listOf(
    "januari",
    "februari",
    "maart",
    "april",
    "mei",
    "juni",
    "juli",
    "augustus",
    "september",
    "oktober",
    "november",
    "december",
)

private val Background = Color(0xFF101016)
private val Surface = Color(0xFF19171F)
private val SurfaceVariant = Color(0xFF24212B)
private val Outline = Color(0xFF393541)
private val Accent = Color(0xFFD7C3FF)
private val Success = Color(0xFF8FE1BD)
private val TextPrimary = Color(0xFFF4EFF8)
private val TextSecondary = Color(0xFFC8C1D1)
private val TextMuted = Color(0xFF9D96A7)
private val ErrorSurface = Color(0xFF3C2026)
private val ErrorText = Color(0xFFFFDAD6)
