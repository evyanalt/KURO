npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw "Web tests failed" }
npm.cmd run android:sync
if ($LASTEXITCODE -ne 0) { throw "Android asset sync failed" }
Push-Location android
try {
    .\gradlew.bat --no-daemon --max-workers=1 "-Dorg.gradle.jvmargs=-Xmx640m" "-Pkotlin.compiler.execution.strategy=in-process" :core:test :somtoday:test :app:testDebugUnitTest :app:assembleRelease
    if ($LASTEXITCODE -ne 0) { throw "Android tests or signed APK build failed" }
} finally {
    Pop-Location
}