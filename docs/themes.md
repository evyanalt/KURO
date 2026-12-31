# KURO theme packages

KURO theme packages use schema version 1. The machine-readable configuration schema is [`schemas/kuro-theme.schema.json`](./schemas/kuro-theme.schema.json), and runtime parsing and archive validation live in `src/lib/themeConfig.ts`.

Each `.zip` package contains exactly these three files at its root:

```text
theme.json
light.css
dark.css
```

`theme.json` contains portable theme metadata and a seed color for KURO's own Material 3 palette. Its `assets.target` is currently fixed to `somtoday-mod`; the CSS files are only offered for copying or downloading and are never injected into the KURO application.

Example configuration:

```json
{
  "schemaVersion": 1,
  "id": "sample-theme",
  "name": "Sample Theme",
  "author": {
    "name": "Theme Author"
  },
  "description": "A short description of the theme.",
  "seedColor": "#4A7A94",
  "assets": {
    "target": "somtoday-mod",
    "light": "light.css",
    "dark": "dark.css"
  }
}
```

Theme IDs are lowercase letters, digits, and hyphens, beginning with a letter or digit. Names and author names are limited to 80 characters; descriptions to 500 characters. Seed colors use `#RRGGBB`. Packages are limited to 1 MB compressed, 16 KB for configuration, and 256 KB per CSS file. Extra files, directories, unsupported schema versions, duplicate IDs, and unsafe archive paths are rejected. Imported themes are saved in browser local storage and can be exported again from their details page.

The Nord and Vesper theme configs are kept beside their authored Somtoday Mod CSS files under `themes/somtoday/`.

## KURO application themes

The web theme builder uses a separate, versioned format described by [`schemas/kuro-application-theme.schema.json`](./schemas/kuro-application-theme.schema.json). Version 2 holds the generated seed color, editable light/dark Material 3 roles, metadata, optional raster background images, and a validated animated-background identifier and configuration. Runtime parsing in `src/lib/kuroTheme.ts` migrates version 1 application themes to version 2 with animated backgrounds disabled. It is not a Somtoday Mod configuration or CSS package.

The builder supports manual seed colors, extracting a seed from an image, role-by-role palette editing, separate light/dark backgrounds, live previews, KURO application, JSON import/export, and light/dark CSS downloads. Animated backgrounds are configured separately under **Themes → Backgrounds**. The page uses a React Bits option wheel to select one effect at a time, with an alternate dropdown selector; a new effect is applied automatically after it remains selected for one second. Other settings are available from the expandable settings panel, and the selector can be shown or hidden with its switch. Hiding the selector also disables the animated background. Settings apply to KURO immediately and the effect previews behind sample schedule UI. Background colors follow the active Material 3 palette by default; enabling color overrides saves explicit colors in the existing nullable color fields. Disabled overrides (`null`) continue to follow the active palette. To include the current background configuration in a shareable theme, save or export that theme with the Theme Builder.

The available React Bits effects use adapted copies of the official TypeScript/CSS registry components; only the selected, animated effect is lazy-loaded. Renderers are capped at a 1x or 2x pixel ratio for mobile performance. Static CSS fallbacks are used when motion is disabled or reduced motion is requested. No arbitrary code or component source is serialized into themes.

The effects are adapted from the official React Bits registry: [Particles](https://reactbits.dev/r/Particles-TS-CSS.json), [Silk](https://reactbits.dev/r/Silk-TS-CSS.json), [GradientASCII](https://reactbits.dev/r/GradientASCII-TS-CSS.json), [ColorBends](https://reactbits.dev/r/ColorBends-TS-CSS.json), [Scanner](https://reactbits.dev/r/Scanner-TS-CSS.json), and [SideRays](https://reactbits.dev/r/SideRays-TS-CSS.json). The [OptionWheel](https://reactbits.dev/r/OptionWheel-JS-CSS.json) and [SquishSwitch](https://reactbits.dev/r/SquishSwitch-JS-CSS.json) UI components are also adapted from React Bits. ColorBends uses the Three.js runtime dependency, distributed under MIT. KURO observes the [MIT + Commons Clause license](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md); attribution and license text are included in [`licenses/REACT_BITS_COMPONENTS.md`](./licenses/REACT_BITS_COMPONENTS.md). WebGL resources and listeners are cleaned up when renderers unmount.

The Android live-wallpaper feature is discontinued. KURO cannot reproduce its React/WebGL animated backgrounds through Android `WallpaperService` with sufficient visual parity. Animated backgrounds remain available only inside the KURO app.

For the workflow to add another prompt-supplied React Bits background, see [`adding-react-bits-background.md`](./adding-react-bits-background.md).

Save a draft to add it to the persistent **My themes** section, or import a downloaded `name.kuro-theme.json` file to validate and save it there. Existing IDs are not silently overwritten during import; open the saved theme to edit/update it. Presets and custom themes are listed separately, and custom entries can be edited, applied, or deleted. It warns when manually edited foreground/background pairs fall below 4.5:1 contrast. Image processing stays in the browser; background images are resized and stored as bounded PNG/JPEG/WebP data URLs. KURO validates these fields and applies the palette and animated-background configuration through its own preference provider. Invalid background effect data falls back to the disabled default. Imported Somtoday Mod CSS stays inert and is not executed or applied to KURO.

The interface credits Somtoday Mod as inspiration for the customization workflow. KURO is an independent implementation; it does not copy or execute the extension's builder code.

### KURO CSS import

The builder's **Import KURO CSS** action accepts CSS containing a `:root` light block, a `:root[data-theme="dark"]` block, or both. It imports recognized `--md-sys-color-*` values and optional local PNG/JPEG/WebP data-image backgrounds; omitted roles retain their current palette values. CSS export/import does not include animated-background settings; use the versioned KURO application-theme JSON to share them. The parser rejects arbitrary selectors, at-rules, external URLs, and unrelated declarations. Imported CSS is parsed as data and is never executed or injected into KURO.

### Somtoday Mod generation

Choose **Download Somtoday Mod ZIP** in the builder to create a versioned package from the current Material 3 palette. It exports `theme.json`, `light.css`, and `dark.css` in the same format as the existing theme library. The generator maps primary, secondary, tertiary, error, and surface roles to Somtoday Mod tokens. Since Material 3 has no dedicated success or warning roles, it maps success to secondary and warning to tertiary; review those approximate mappings before use. This CSS is only for Somtoday Mod and is never applied by KURO.

The theme library's **Theme resources** section provides Matugen templates, a configuration example, a build guide, and separate AI prompts for KURO and Somtoday Mod. The resources are also available in [`public/theme-resources/`](../public/theme-resources/). Matugen template syntax and configuration are based on its [official template](https://iniox.github.io/docs/matugen/templates/) and [configuration](https://iniox.github.io/docs/matugen/configuration/) documentation.
