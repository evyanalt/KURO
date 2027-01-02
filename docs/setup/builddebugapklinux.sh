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

# Helper for consistent logging
log_info() { echo -e "${BLUE}[build]${RESET} $1"; }
log_success() { echo -e "${GREEN}[build]${RESET} $1"; }
log_error() { echo -e "${RED}[build]${RESET} $1"; }

# Track execution time
START_TIME=$(date +%s)
trap 'ELAPSED=$(( $(date +%s) - START_TIME )); log_info "Total execution time: ${ELAPSED}s"' EXIT

# 1. Check for connected ADB devices
log_info "Checking for ADB devices..."
if ! adb devices | grep -qw "device"; then
    log_error "No connected devices found."
    read -rp "Do you want to connect a wireless device? [Y/n]: " response
    
    if [[ ! "$response" =~ ^[Nn]$ ]]; then
        read -rp "Device IP and port (e.g., 192.168.1.50:5555): " ip_port
        adb connect "$ip_port"
        
        # Verify the device actually registered
        if ! adb devices | grep -qw "device"; then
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

log_info "Building debug APK..."
JAVA_HOME="/opt/android-studio/jbr" \
ANDROID_HOME="$HOME/Android/Sdk" \
bash ./gradlew --no-daemon assembleDebug

# 3. Install APK
log_info "Checking for connected devices before install..."
if ! adb devices | grep -qw "device"; then
    log_error "No connected devices found. APK built at: $APK_PATH"
    exit 1
fi

log_info "Installing debug APK on connected device..."
adb install -r "$APK_PATH"

log_success "Build process completed!"