# Pre-release notes. Not just git commit changes.
# Info
Version code: 6
Version name: v0.1.0-alpha.5
Build date: x
Icon: Pattern Waves
## It's reccomended to delete/reset the old version of the app before installing this one!
# Changes
## Themes
- Added standalone Somtoday Mod CSS import to the theme builder.
- Updated CSS import feedback to cover both KURO and Somtoday Mod formats.
## Onboarding and settings
- Added a first-run setup for school, provider, notifications, appearance, inline account connection, and a finished screen.
- Added optional GitHub starring and Discord community links to the finished screen.
- Set the default appearance to the Vesper seed palette with a randomly selected animated background.
- Added a settings reset action for local preferences while preserving connected accounts and timetable data.
## Homework
- Made homework display in a scrollable list instead of one huge list.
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

# Testing focuses
- Test the standalone Somtoday Mod CSS import and verify feedback for both KURO and Somtoday Mod formats.
- Complete first-run setup, including school/provider selection, notifications, appearance, inline account connection, and the finished screen.
- Verify the settings reset preserves connected accounts and timetable data, and that provider/school state and border styling are correct.
- Check scrollable homework, expanded next-day homework, HTML formatting, dates, icons, and top-of-day placement.
- Test lesson, break, daily, and timetable-change notifications, including Android scheduling and permission prompts.
- Try the experimental Somtoday grade pulling on web and Android and confirm the read-only behavior and 404 response handling.
- Test animated wheel/dropdown backgrounds, auto-apply, expandable settings, and hiding a background without issues.
- Verify Material You 3 appearance, Vesper/Plasma defaults, provider animation, and the app icon.

# Links
[This release on Github]() | [Download this release's apk]() | [Cloudflare website](https://kuro-24h.pages.dev/) (Only demo.)
-# only download apk's from github!
