#!/usr/bin/env bash
set -e 

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RESET='\033[0m'

PROJECT_DIR="$HOME/Documents/KURO"
ANDROID_DIR="$PROJECT_DIR/android"
APK_PATH="$ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk"
WEAROS=false

if [[ "${1:-}" == "--wearos" ]]; then
    WEAROS=true
elif [[ $# -gt 0 ]]; then
    echo "Usage: $0 [--wearos]"
    exit 2
fi

# Helper for consistent logging
log_info() { echo -e "${BLUE}[build]${RESET} $1"; }
log_success() { echo -e "${GREEN}[build]${RESET} $1"; }
log_error() { echo -e "${RED}[build]${RESET} $1"; }

get_devices() {
    adb devices | awk 'NR > 1 && $2 == "device" { print $1 }'
}

# Track execution time
START_TIME=$(date +%s)
trap 'ELAPSED=$(( $(date +%s) - START_TIME )); log_info "Total execution time: ${ELAPSED}s"' EXIT

# 1. Check for connected ADB devices
log_info "Checking for ADB devices..."
mapfile -t DEVICE_IDS < <(get_devices)
if [[ ${#DEVICE_IDS[@]} -eq 0 ]]; then
    log_error "No connected devices found."
    read -rp "Do you want to connect a wireless device? [Y/n]: " response
    
    if [[ ! "$response" =~ ^[Nn]$ ]]; then
        read -rp "Device IP and port (e.g., 192.168.1.50:5555): " ip_port
        adb connect "$ip_port"
        
        mapfile -t DEVICE_IDS < <(get_devices)
        if [[ ${#DEVICE_IDS[@]} -eq 0 ]]; then
            log_error "Failed to connect to $ip_port. Check the IP/port and try again."
            exit 1
        fi
    fi
fi

# 2. Build process
log_info "Starting Android debug build process..."
cd "$ANDROID_DIR"

log_success "Syncing project with Gradle files..."
npm run android:sync

GRADLE_ENV=(env "JAVA_HOME=/opt/android-studio/jbr" "ANDROID_HOME=$HOME/Android/Sdk")
if $WEAROS; then
    log_info "Building Wear OS debug APK..."
    TASKS=$("${GRADLE_ENV[@]}" bash ./gradlew --no-daemon tasks --all)
    WEAR_TASK=""
    for candidate in :wear:assembleDebug :wearable:assembleDebug :wearos:assembleDebug assembleWearosDebug; do
        if grep -Fq "$candidate" <<< "$TASKS"; then
            WEAR_TASK="$candidate"
            break
        fi
    done
    if [[ -z "$WEAR_TASK" ]]; then
        log_error "Could not find a Wear OS Gradle task (tried :wear, :wearable, :wearos, and assembleWearosDebug)."
        exit 1
    fi
    "${GRADLE_ENV[@]}" bash ./gradlew --no-daemon "$WEAR_TASK"
    APK_PATH=$(find "$ANDROID_DIR" -type f -path '*/build/outputs/apk/*' -iname '*.apk' \
        | grep -iE 'wear|wearos' | head -n 1 || true)
    if [[ -z "$APK_PATH" ]]; then
        log_error "Wear OS build completed, but no Wear OS APK was found."
        exit 1
    fi
else
    log_info "Building debug APK..."
    "${GRADLE_ENV[@]}" bash ./gradlew --no-daemon assembleDebug
fi

# 3. Install APK
log_info "Checking for connected devices before install..."
mapfile -t DEVICE_IDS < <(get_devices)
if [[ ${#DEVICE_IDS[@]} -eq 0 ]]; then
    log_error "No connected devices found. APK built at: $APK_PATH"
    exit 1
fi

log_info "Installing debug APK on ${#DEVICE_IDS[@]} connected device(s)..."
for device_id in "${DEVICE_IDS[@]}"; do
    log_info "Installing on $device_id..."
    adb -s "$device_id" install -r "$APK_PATH"
done

log_success "Build process completed!"