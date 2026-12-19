# KURO theme resources

## Importing KURO CSS

In the theme builder, choose **Import KURO CSS** and select a CSS file containing KURO's `--md-sys-color-*` custom properties. The importer accepts a `:root` block for light mode and/or a `:root[data-theme="dark"]` block for dark mode. It imports recognized Material 3 colors and optional local PNG, JPEG, or WebP data-image backgrounds. Missing color roles keep their current values.

CSS is parsed as data; it is never injected into the page or executed. To keep imports safe and predictable, the importer rejects selectors, at-rules, external URLs, and unrelated CSS declarations. Use **Export CSS** in the builder as a known-good starting point for an AI prompt.

## Creating a Somtoday Mod theme from KURO

Edit the name, author, description, seed, and light/dark Material 3 palette in KURO's builder, then choose **Download Somtoday Mod ZIP**. The resulting ZIP contains `theme.json`, `light.css`, and `dark.css`, matching KURO's versioned Somtoday Mod theme package format. It can be imported from the theme library.

The generator maps Material 3 primary, secondary, tertiary, error, and surface roles to Somtoday Mod tokens. Material 3 does not define dedicated success and warning roles, so the generated CSS maps success to secondary and warning to tertiary. Review those mappings for your use case. Generated Somtoday Mod CSS is for external Somtoday Mod use only; KURO does not apply or execute it.

## Matugen templates

The downloadable CSS files in `matugen/` use Matugen's expression syntax (`{{ ... }}`) and conditional block syntax (`<* ... *>`). The KURO template emits the active light or dark mode as a KURO CSS block that the builder can import. The Somtoday Mod template emits common Somtoday tokens. Both use Matugen's generated Material 3 color roles.

1. Download the template(s) and `config.example.toml`.
2. Put the templates beside your Matugen `config.toml`, or update their paths in the example configuration. Create the `generated` directory or change the output paths.
3. Generate colors with Matugen using your chosen image or seed. Repeat for light and dark schemes if you want separate output files; the templates emit the mode selected by Matugen.
4. Import the generated KURO CSS into the builder, or place the Somtoday Mod CSS files into a package with a matching `theme.json`.

See the [official Matugen template documentation](https://iniox.github.io/docs/matugen/templates/) and [configuration documentation](https://iniox.github.io/docs/matugen/configuration/) for current syntax and options.

## AI prompts

The downloadable prompts specify the KURO JSON schema and the Somtoday Mod package file layout. Review AI-generated colors for contrast and check CSS tokens against the Somtoday Mod version you use. Never install CSS that you have not reviewed.
