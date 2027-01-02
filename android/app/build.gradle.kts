import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.serialization)
}

val releaseSigningPropertiesFile = rootProject.file("keystore.properties")
val releaseSigningProperties = Properties().apply {
    if (releaseSigningPropertiesFile.isFile) {
        releaseSigningPropertiesFile.inputStream().use(::load)
    }
}
val releaseSigningPropertyNames = listOf("storeFile", "storePassword", "keyAlias", "keyPassword")
val hasReleaseSigningProperties = releaseSigningPropertyNames.all { name ->
    !releaseSigningProperties.getProperty(name).isNullOrBlank()
}

android {
    namespace = "com.evyan.kuro"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.evyan.kuro"
        minSdk = 26
        targetSdk = 35
        versionCode = 7
        versionName = "0.1.0-alpha.6"
        manifestPlaceholders["appAuthRedirectScheme"] = "somtoday"
    }

    signingConfigs {
        if (hasReleaseSigningProperties) {
            create("release") {
                storeFile = rootProject.file(releaseSigningProperties.getProperty("storeFile"))
                storePassword = releaseSigningProperties.getProperty("storePassword")
                keyAlias = releaseSigningProperties.getProperty("keyAlias")
                keyPassword = releaseSigningProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        getByName("release") {
            if (hasReleaseSigningProperties) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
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
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.work.runtime.ktx)
    implementation(libs.appauth)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.datetime)
    implementation(libs.play.services.wearable)
    testImplementation(libs.junit)
}

apply(from = "capacitor.build.gradle")

val validateReleaseSigning = tasks.register("validateReleaseSigning") {
    doLast {
        if (!releaseSigningPropertiesFile.isFile || !hasReleaseSigningProperties) {
            throw GradleException(
                "Release signing is not configured. Follow docs/setup/ANDROID_ALPHA_RELEASE.md.",
            )
        }
        val keystore = rootProject.file(releaseSigningProperties.getProperty("storeFile"))
        if (!keystore.isFile) {
            throw GradleException("The release keystore configured in android/keystore.properties was not found.")
        }
    }
}

tasks.configureEach {
    if (name == "preReleaseBuild") {
        dependsOn(validateReleaseSigning)
    }
}

tasks.withType<Test>().configureEach {
    maxHeapSize = "256m"
}
