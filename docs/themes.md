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
