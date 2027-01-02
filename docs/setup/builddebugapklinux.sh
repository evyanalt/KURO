RED='\033[0;31m'
GREEN='\033[0;32m'
RESET='\033[0m'
START_TIME=$(date +%s)
trap 'ELAPSED=$(( $(date +%s) - START_TIME )); echo -e "\033[34m[build]\033[0m Total execution time: ${ELAPSED}s"' EXIT
BLUE='\033[0;34m'
echo -e "\033[34m[build]\033[0m Checking for ADB devices"
adb devices | grep -w "device" > /dev/null
if [ $? -ne 0 ]; then
    echo -e "\033[31m[build]\033[0m No connected devices found. Do you want to connect a device? Y/n"
    read response
    if [ "$response" != "N" ] && [ "$response" != "n" ]; then
        echo -e "\033[34m[build]\033[0m Device ip and port:"
        read response
        adb connect $response
        if [ $? -ne 0 ]; then
            echo -e "\033[31m[build]\033[0m Failed to connect to device. Please check the IP and port and try again."
            exit 1 
        fi
    fi
fi
echo -e "\033[34m[build]\033[0m Starting android debug build process"
cd /home/evyans/Documents/KURO/android
echo -e "\033[32m[build]\033[0m Syncing project with Gradle files"
npm run android:sync
echo -e "\033[34m[build]\033[0m Building debug APK"
JAVA_HOME=/opt/android-studio/jbr ANDROID_HOME=/home/evyans/Android/Sdk bash gradlew --no-daemon assembleDebug
echo -e "\033[34m[build]\033[0m Checking for connected devices"
adb devices | grep -w "device" > /dev/null
if [ $? -ne 0 ]; then
    echo -e "\033[31m[build]\033[0m No connected devices found. Manually install it or connect a device and try again."
    exit 1
fi
echo -e "\033[34m[build]\033[0m Installing debug APK on connected device"
adb install -r /home/evyans/Documents/KURO/android/app/build/outputs/apk/debug/app-debug.apk
echo -e "\033[32m[build]\033[0m Build process completed."