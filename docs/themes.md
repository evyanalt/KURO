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

The web theme builder uses a separate format described by [`schemas/kuro-application-theme.schema.json`](./schemas/kuro-application-theme.schema.json). This format holds the generated seed color, editable light/dark Material 3 roles, metadata, and optional raster background images. It is not a Somtoday Mod configuration or CSS package.

The builder supports manual seed colors, extracting a seed from an image, role-by-role palette editing, separate light/dark backgrounds, live previews, KURO application, JSON import/export, and light/dark CSS downloads. Save a draft to add it to the persistent **My themes** section, or import a downloaded `name.kuro-theme.json` file to validate and save it there. Existing IDs are not silently overwritten during import; open the saved theme to edit/update it. Presets and custom themes are listed separately, and custom entries can be edited, applied, or deleted. It warns when manually edited foreground/background pairs fall below 4.5:1 contrast. Image processing stays in the browser; background images are resized and stored as bounded PNG/JPEG/WebP data URLs. KURO validates these fields and applies the palette through its own preference provider. Imported Somtoday Mod CSS stays inert and is not executed or applied to KURO.

The interface credits Somtoday Mod as inspiration for the customization workflow. KURO is an independent implementation; it does not copy or execute the extension's builder code.
