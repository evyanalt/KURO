# KURO Android widgets

KURO currently provides four Android home-screen widgets: **Next lessons**, **Today's timetable**, **Current lesson**, and **School day end**. They render the normalized timetable snapshot already stored on the device and never receive provider credentials. The **Settings → Widgets** page lists installed instances and available types. Each installed widget can be edited independently; a saved type default is used when adding future widgets.

## Supported builder options

- Background, primary text, secondary text, and border colors.
- Background opacity, corner radius, outline/no-outline border, and inner padding.
- Text scale and visible lesson count (up to three for Next lessons and five for Today's timetable).
- Visibility of the date, last-updated label, and room.
- Android system dynamic colors on Android 12 and newer.
- In-app preview, versioned JSON download/import, and sharing of presentation settings.

The Current lesson widget shows the active lesson when one is in progress, or the next lesson between classes. School day end uses the end time of the last non-cancelled lesson in the provider timetable; it does not substitute a Schedule Profile estimate. Per-instance appearance settings and type defaults are stored locally in app-private preferences. Pinning is initiated through Android's launcher API; the launcher may decline or may not support pin requests. Installed widgets remain manageable through the launcher even when it does not support this shortcut.

## Portable format and privacy

Exports use a JSON object shaped like:

```json
{
  "format": "kuro-widget-config",
  "version": 1,
  "type": "nextLesson",
  "configuration": {
    "schemaVersion": 1,
    "backgroundColor": "#F8F5FF",
    "textColor": "#1D1B20",
    "secondaryTextColor": "#49454F",
    "borderColor": "#E7E0EC",
    "backgroundOpacity": 100,
    "cornerRadiusDp": 24,
    "paddingDp": 16,
    "textScalePercent": 100,
    "visibleLessons": 3,
    "showDate": true,
    "showUpdatedAt": true,
    "showRoom": true,
    "dynamicColors": false,
    "borderStyle": "outline"
  }
}
```

Both `version` and `configuration.schemaVersion` are validated. Unknown formats, invalid values, and unsupported versions are rejected. The portable configuration contains **no timetable rows, account identifiers, provider tokens, or other credentials**. Import applies the appearance configuration only after the user saves it in the Android app.

## Refresh behavior and limitations

Widget data is read from the local cache. KURO refreshes installed widgets after app-driven timetable/provider changes and on relevant system date/time changes. Android and individual launchers control scheduling and may throttle or defer updates; KURO does not promise a custom refresh interval or poll providers from widget rendering.

The preview uses sample timetable content and is not a screenshot of the launcher. Android launchers choose the final dimensions and may crop content differently.

## Not included yet

Background-image selection, additional widget types (after-break, appointments, homework, compact layout), configurable typography families/icons/layout variants, and custom refresh intervals are deferred. The builder does not expose controls that the current `RemoteViews` implementation cannot reliably honor.
