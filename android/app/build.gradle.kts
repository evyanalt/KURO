plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.serialization)
}

android {
    namespace = "com.evyan.kuro"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.evyan.kuro"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        manifestPlaceholders["appAuthRedirectScheme"] = "somtoday"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }
}

dependencies {
    implementation(project(":core"))
    implementation(project(":somtoday"))
    implementation(project(":capacitor-android"))
    implementation(libs.androidx.work.runtime.ktx)
    implementation(libs.appauth)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.datetime)
    testImplementation(libs.junit)
}

apply(from = "capacitor.build.gradle")

tasks.withType<Test>().configureEach {
    maxHeapSize = "256m"
}
