# Build & Dependencies

## Version Catalog (`gradle/libs.versions.toml`)
Defined dependency versions for the project:

### Core Android
- `agp`: `9.5.3` (Android Gradle Plugin)
- `kotlin`: `2.2.10` (Kotlin compiler)
- `androidxBrowser`: `1.8.0` (browser custom tabs)
- `androidx-core-ktx`: `coreKtx` = `1.10.1`

### Compose UI / Tooling
- `composeBom`: `2026.02.01` (Compose Bill of Materials)
- `composeMaterial3`: `1.5.6`
- `composeFoundation`: `1.5.6`
- `composeUiTooling`: `1.5.6`
- `composeMaterialIconsExtended`: part of composeBom
- `composeUiTestJUnit4`: test support
- `wearToolingPreview`: `1.0.0` (wearable Compose preview)
- `coreSplashscreen`: `1.2.0` (splash screen API)

### Lifecycle / Architecture
- `lifecycleRuntimeKtx`: `2.6.1`
- `activityCompose`: `1.13.0`
- `workManager`: `2.10.1`

### Google Services / Play
- `playServicesWearable`: `20.0.1` (for Wear OS features)

### Testing
- `junit`: `4.13.2` (unit tests)
- `junitVersion`: `1.1.5` (AndroidX test extensions)
- `espressoCore`: `3.5.1` (UI tests)

### Glance / Wear Compose
- `glance`: `1.2.0` (widget/app widget framework)
- `composeMaterial3` in libs: `compose-material3` = `androidx.wear.compose.compose-material3` (Wear Compose Material3)
- `composeFoundation` in libs: `androidx.wear.compose.compose-foundation` (Wear Foundation)
- `composeUiTooling` in libs: `androidx.wear.compose.compose-ui-tooling` (Wear UI tooling)
- `androidx.wear.tooling-preview`: `androidx.wear:wear-tooling-preview` (`wearToolingPreview` version)

### Kotlin Serialization
- `kotlinxSerialization`: `1.9.0` (JSON serialization plugin)

## Plugin Catalog (`gradle/plugins.gradle.kts` or plugin definitions in module files)
Defined plugins:

| Plugin ID | Purpose | Version |
|---|---|---|
| `com.android.application` / `com.android.library` | Android application/library | `agp` ref |
| `org.jetbrains.kotlin.plugin.compose` | Kotlin Compose | `kotlin` ref |
| `org.jetbrains.kotlin.plugin.serialization` | Kotlin Serialization | `kotlin` ref |

### Mobile Module Dependencies
```kotlin
dependencies {
    // Project modules
    implementation(project(":shared"))

    // Compose BOM platform
    implementation(platform(libs.androidx.compose.bom))

    // Activity and lifecycle
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.ktx)

    // Material Design 3
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons.extended)

    // Core and foundation
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.wear.tooling.preview)  // Wear preview support

    // Browser integration
    implementation(libs.androidx.browser)

    // Glance widget support
    implementation(libs.androidx.glance.appwidget)

    // WorkManager for background sync
    implementation(libs.androidx.work.runtime.ktx)

    // Serialization
    implementation(libs.kotlinx.serialization.json)

    // Google Play Services Wearable
    implementation(libs.play.services.wearable)

    // Test dependencies
    testImplementation(libs.junit)
    androidTestImplementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.junit)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
    debugImplementation(libs.androidx.compose.ui.tooling)
}
```

### Wear Module Dependencies
```kotlin
dependencies {
    // Project modules
    implementation(project(":shared"))

    // Compose BOM platform
    implementation(platform(libs.androidx.compose.bom))

    // Wear-specific Compose libraries
    implementation(libs.androidx.compose.foundation)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.ui.tooling)

    // Material3 for Wear
    implementation(libs.compose.material3)

    // Wear Foundation & UI tooling
    implementation(libs.compose.ui.tooling)

    // Google Play Services Wearable
    implementation(libs.play.services.wearable)

    // Test dependencies
    androidTestImplementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
    debugImplementation(libs.androidx.compose.ui.tooling)
}
```

### Shared Module Dependencies
```kotlin
dependencies {
    // Serialization
    implementation(libs.kotlinx.serialization.json)

    // JUnit unit tests
    testImplementation(libs.junit)

    // Compile SDK & min SDK
    // (defined in android block, not in dependencies)
}
```

## API Features Used
- **Wearable Data Layer**: `Wearable.getDataClient().putDataItem()`, `Wearable.getMessageClient().sendMessage()` (limited use — message /refresh only).
- **WorkManager**: Periodic sync every 6 hours with network connectivity constraint; unique work name; retry on failure.
- **Android Keystore**: AES-256 GCM encryption for refresh tokens (pending login blob also uses same crypto).
- **Custom Tabs**: Browser intent for OAuth authorization code flow via `CustomTabsIntent.Builder().launchUrl()`.
- **App Widgets**: `AppWidgetManager`, `SomWearWidgetReceiver`, configuration activity, preset encode/decode with custom JSON serializers.
- **Notification Channels**: `NotificationChannel(CHANNEL_ID, "Roostersynchronisatie", IMPORTANCE_DEFAULT)` on API >= 30.
- **Permissions**: `INTERNET`, `POST_NOTIFICATIONS`, `WAKE_LOCK`, `hardware.type.watch`.
- **Content-Range parsing**: regex `items\s+(\d+)-(\d+)/(\d+|\*)` for paginated API results.
- **Static/dynamic theming**: `lightColorScheme`, `darkColorScheme`, dynamic color on API >= S (Android 12).
- **Glance integration**: widget presets stored as JSON, encoded/decoded via kotlinx.serialization with `ignoreUnknownKeys = false; encodeDefaults = true`.

## Known Gradle / Build Issues
- Kotlin 2.2.10 and Compose 2026.02.01 version alignment may require careful `kotlinx-serialization-json` version coordination.
- `androidx.wear.tooling-preview` version may need to match Compose BOM; currently `1.0.0` defined separately.
- Wear Compose dependencies reference `compose-material3` and `compose-ui-tooling` under `androidx.wear.compose` group — version resolution depends on the BOM and potential conflicts with mobile Compose versions.