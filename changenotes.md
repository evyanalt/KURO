# Pre-release notes. Not just git commit changes.
# Info
Version code: 6
Version name: v0.1.0-alpha.5
Build date: x
Icon: Pattern Waves

# Changes
## Homework
- Made homework display in a scrollable list instead of one huge list (reactbits: Animated List)
- Fixed homework icons
- Made homework for the next day display expanded as it's own section
## Other
- Made the provider selector cogwheel spin a full 360 so the rotation animation is seamless.
- Fixed border radiusses in the settings.
- Made the provider state actually display correctly on the settings page.
- Moved the school selector page to a seperate page.

# New features
- Added experimental, read-only Somtoday grade pulling on web and Android; both the documented grade request and homework-style pagination fallback returned HTTP 404 on the connected test account.
- Debug builds include a short, sanitized provider response for Somtoday API failures; the live 404 has no body and includes Somtoday-path Cloudflare response headers. Homework requests and the student lookup succeed, so an authoritative current grade endpoint contract is needed.
- Homework displays on the top of the day it's date is set to
- Added React Bits wheel and dropdown animated-background selectors, one-second auto-apply, expandable settings, and a hide action that also disables the background.
- Per-release app icon with all verions listed in media/brand/logo-fx/versioncodes.md

# Links
[This release on Github]() | [Download this release's apk]() | [Cloudflare website](https://kuro-24h.pages.dev/) (Only demo.)
-# only download apk's from github!
