# Pre-release notes. Not just git commit changes.
# Info
Version code: 6
Version name: v0.1.0-alpha.5
Build date: x
Icon: Pattern Waves

# Changes
## Themes
- Added standalone Somtoday Mod CSS import to the theme builder.
- Updated CSS import feedback to cover both KURO and Somtoday Mod formats.
## Onboarding and settings
- Added a first-run setup for school, provider, notifications, appearance, inline account connection, and a finished screen.
- Added optional GitHub starring and Discord community links to the finished screen.
- Set the default appearance to the Vesper seed palette with the Plasma background.
- Added a settings reset action for local preferences while preserving connected accounts and timetable data.
## Homework
- Made homework display in a scrollable list instead of one huge list. (reactbits: Animated List)
- Fixed homework icons.
- Made homework for the next day display expanded as it's own section.
- Added html tag support for homework.
## Other
- Made the provider selector cogwheel spin a full 360 so the rotation animation is seamless.
- Fixed border radiusses in the settings.
- Made the provider state actually display correctly on the settings page.
- Moved the school selector page to a seperate page.

# New features
- Added opt-in lesson, break, daily, and timetable-change notifications with Android local scheduling, permission controls, and browser foreground delivery.
- Discontinued the Android live-wallpaper feature because KURO cannot reproduce the React/WebGL animated backgrounds on a native `WallpaperService` with sufficient parity.
- Added experimental, read-only Somtoday grade pulling on web and Android; both return 404.
- Homework displays on the top of the day it's date is set to.
- Added React Bits wheel and dropdown animated-background selectors, one-second auto-apply, expandable settings, and a hide action that also disables the background.
- Per-release app icon with all verions listed in media/brand/logo-fx/versioncodes.md
- Added the option to use the system's material you 3 theme.

# Links
[This release on Github]() | [Download this release's apk]() | [Cloudflare website](https://kuro-24h.pages.dev/) (Only demo.)
-# only download apk's from github!
