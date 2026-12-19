# Architecture

## Module Structure
```
mobile/   - Main application UI and logic
wear/     - Wear OS companion app
shared/   - Shared data models and utilities
```

## Mobile Module Structure
- **auth/**: OAuth 2.0 client, token management, credential storage
- **callbacktest/**: Callback testing utilities for OAuth flows
- **sync/**: Periodic synchronization workers and message handling
- **widget/**: App widgets, configuration, and scheduling
- **ui/**: Compose UI theme, typography, colors
- **MainActivity.kt**: Main activity entry point

## Wear OS Module Structure
- **presentation/**: Main activity and data display
- **theme/**: Wear OS theming

## Shared Module Structure
- **Timetable.kt**: Core data models:
  - `Lesson`: Individual lesson details
  - `Homework`: Assignment data
  - `TimetableDay`: Day's schedule
  - `TimetableResponse`: API response wrapper
  - `MockTimetableRepository`: Demo data for offline mode

## Data Flow
```
User Action → UI Component → Repository → API Client → Somtoday API
                                      ↓
                              Local Cache (SharedPreferences)
                                      ↓
                              UI State Updates
```

## Key Components

### SomtodayAuthClient
Handles OAuth 2.0 authentication flow:
- PKCE code generation and verification
- Token storage (encrypted via Android Keystore)
- Refresh token management
- API base URL validation

### SomtodayApiClient
REST API client for Somtoday:
- Paginated API calls with Content-Range parsing
- Lesson and homework parsing from JSON
- Error handling and status code mapping
- Session expiration handling

### PhoneTimetableRepository
Repository layer that:
- Switches between demo and connected modes
- Caches responses in SharedPreferences
- Coordinates with widget updates

### TimetableSync
Background synchronization:
- Periodic sync worker (every 6 hours)
- Wear OS message handling
- Data change notifications

## Design Patterns
- **Repository Pattern**: Abstract data access through repository interfaces
- **Singleton Pattern**: Auth client as singleton for token management
- **MVVM-like**: State observed through SharedPreferences listeners
- **Dependency Injection**: Manual injection via constructors