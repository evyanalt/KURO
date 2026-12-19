# SomWear Overview

SomWear is a school management application designed for students to view their timetables, homework, grades, and schedule. It integrates with the Somtoday platform to provide real-time data while supporting offline functionality through local caching and periodic synchronization.

## Key Features
- **Timetable Management**: View daily schedules, upcoming lessons, and current lesson progress
- **Homework Tracking**: View assignments with due dates, subjects, and completion status
- **Grade Management**: View grades, scores, and performance metrics
- **Offline Support**: Full functionality with local data caching
- **Periodic Sync**: Automatic synchronization with Somtoday platform
- **Widget Support**: Customizable widgets for home screen and notification system

## Architecture Overview
SomWear is organized into three main modules:
1. **Mobile App (mobile)**: Main user interface, UI components, and user interactions
2. **Wear OS App (wear)**: Companion app for smartwatches with limited features
3. **Shared Module (shared)**: Common data models, utilities, and business logic

Data flows between modules through shared data models and API clients. The mobile app uses the Somtoday API client to fetch and store timetable and homework data, which is then displayed through Compose UI components.

## System Flow
1. **Authentication**: OAuth 2.0 flow with PKCE for secure token exchange
2. **Data Retrieval**: API client fetches timetable and homework data from Somtoday REST API
3. **Local Caching**: Data is stored in SharedPreferences with encryption for sensitive data
4. **Sync Mechanism**: Periodic background worker refreshes data and notifies UI
5. **UI Display**: Compose UI renders timetable data with dynamic layouts