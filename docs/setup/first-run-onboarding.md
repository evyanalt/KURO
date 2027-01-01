# First-run onboarding

## Goal

Give new KURO users a short introduction and let them configure the essentials before opening their timetable. On first launch, KURO opens the onboarding flow; setup finishes with a dedicated confirmation screen.

## Flow at a glance

```text
Welcome → School (optional) → Provider → Notifications → Appearance → Connect → Finished → KURO
```

Users can skip a step or jump to the finished page at any point. Completing setup prevents it from appearing on later launches; users can still change their choices in Settings.

## Steps

### 1. Welcome

- Fade in the KURO logo with the React Bits **MetallicPaint** effect.
- When the logo's intro animation finishes, reveal a **Next** button styled with **SpecularButton** and a compact language switcher beneath it.
- Keep the page focused on the logo, KURO name, language choice, and next button.
- Respect reduced-motion preferences: use a static logo or a short fade, and do not make the user wait for an animation before continuing.

### 2. Choose a school (optional)

Offer school search and selection, with a clear **Skip** action. Save the choice so it is available in Settings and can prefill the provider login details. When a matching schedule profile is available, select it too; if none is found, keep the current profile.

The step searches KURO's school directory and saves the selection using the same local school setting used by Settings. It searches built-in, community, and custom schedule profiles using the same school-name matching rules as Settings. Directory entries that have a Zermelo portal can prefill that portal.

### 3. Choose a provider

Ask whether the user uses **Somtoday** or **Zermelo**. Keep the selected provider active, then continue through notifications and appearance before opening the provider's focused login section.

### 4. Choose notifications

Let users select the reminder types and timings they want, or skip notifications. Save these preferences without prompting for operating-system permission unless the user explicitly chooses **Enable notifications** in this step.

Explain that notification availability depends on the platform and permission:

- Android can deliver local notifications while KURO is closed; precise alarms may need separate system access.
- Web reminders require KURO to remain open in a supported browser tab.
- Reminders need a connected Somtoday or Zermelo account and timetable; they are not generated from demo data.

### 5. Choose appearance

Let users choose light, dark, or device-following system appearance; choose an accent color; apply a saved KURO theme when one exists; and select an animated background or none. On Android, also offer Material You colors. Explain that system appearance and Material You are separate settings:

- **System appearance** follows the device's light or dark setting.
- **Material You (M3) colors** use Android system colors on supported Android versions. This is an independent, Android-only option, not another name for system light/dark mode. If unavailable, KURO falls back to its saved palette.

Appearance choices apply immediately and are saved through KURO's existing preference provider. Users can skip this step without losing their current appearance settings.

New installs start with the Vesper seed color (`#FFC799`), system light/dark mode, and a randomly selected supported animated background. Users can change or disable the background during setup.
When setup is completed, KURO saves the background currently shown, including the random default if it was not changed, so it remains the same on later app launches.

### 6. Connect an account

Show only the selected Somtoday or Zermelo login form in its own onboarding section. Prefill school details where available and provide one connect action. Somtoday web authorization returns to this onboarding section; native Somtoday and Zermelo connections stay in the flow. Users can skip connecting and finish setup.

### 7. Finished

Show the KURO logo again, then softly float in the completion message, optional GitHub-star and Discord links, and **Open KURO** button. Keep opening the app as the primary action and respect reduced-motion preferences.

## Behavior and persistence

- Show onboarding only on a first launch for the current app/browser installation; persist completion after the finished page's open action.
- Each step should save a choice when made, so leaving setup does not discard earlier choices.
- Skipping a step should preserve its existing/default setting rather than silently selecting a new preference.
- Settings remains the place to revisit provider, school, notification, and appearance choices. Its reset action restores local preferences, but keeps connected accounts and timetable data.

## Existing capabilities and constraints

| Area | Existing KURO behavior |
| --- | --- |
| Language | Dutch and English are available and stored locally. |
| Providers | Somtoday and Zermelo login flows exist; onboarding presents only the chosen provider's login section and resumes after Somtoday web authorization. |
| School | Onboarding and Settings use the same local school setting and schedule-profile matching behavior; the school directory also includes some Zermelo portal mappings. |
| Notifications | Preferences are stored locally; permission is requested separately when enabling notifications. |
| Appearance | Onboarding reuses KURO's light, dark, system, seed-color, and Android M3 preferences; Vesper is the default seed palette. |
| Background | A supported animated effect is randomly selected as the first-run default; setup completion saves that effect (or the user's changed choice) so it stays stable on later launches. |

Related details: [Settings](../settings.md), [Themes](../themes.md), and [Somtoday setup](SOMTODAY_SETUP.md).
