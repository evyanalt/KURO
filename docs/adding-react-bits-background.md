# Adding a React Bits background from a prompt

This guide describes how to add a prompt-supplied React Bits effect to KURO's
existing animated background feature. Do not create a second theme or renderer
system.

## 1. Read the prompt and check the registry

- Confirm the component name, implementation variant (prefer TypeScript + CSS),
  usage example, complete source, stylesheet, and all configurable props are
  present. Ask for the missing prompt or source instead of guessing.
- Find the corresponding official React Bits registry item and compare its
  implementation and metadata with the pasted source.
- Review the component's license and all runtime and development dependencies
  before copying or installing anything. Follow the terms in
  [`licenses/REACT_BITS_COMPONENTS.md`](./licenses/REACT_BITS_COMPONENTS.md).
- Use the existing `@react-bits` registry in `components.json` and its shadcn
  command when the matching TypeScript registry item is available. Inspect the
  generated files and dependency changes before integrating them.

## 2. Add one renderer

- Put the component and its CSS in `src/components/`; include a short source
  attribution and registry URL in the component file.
- Use the component's actual parameters rather than approximating its visual
  effect with unrelated CSS.
- Add a typed, validated effect identifier to
  `animatedBackgroundEffectIds` in `src/lib/kuroTheme.ts`. Add the same
  identifier to `docs/schemas/kuro-application-theme.schema.json` and localized
  labels in `src/lib/translations.ts`.
- Add a lazy import and a single renderer branch in
  `src/components/common/AnimatedBackground.tsx`. Only one selected effect
  should mount at a time.
- Map active Material 3 primary, secondary, and tertiary colors by default.
  Keep color overrides optional: `null` means follow the active theme palette.
  Map shared speed, intensity, and opacity only to supported component props;
  do not add controls that have no effect.

## 3. Preserve lifecycle and fallback behavior

- Do not initialize WebGL or canvas work when the effect is disabled, motion is
  disabled, or reduced motion is requested.
- Use the existing `animated` renderer flag and `onInitError` fallback pattern.
  Initialization or context loss must switch to a decorative static fallback.
- Cap pixel ratio for mobile, stop scheduling frames when hidden or off-screen
  where practical, and clean up observers, event handlers, animation frames,
  shaders, buffers, and textures on unmount.
- Use `pointer-events: none` for background layers so the effect never blocks
  app interaction. Keep the background behind real preview UI and preserve
  readable surfaces.

## 4. Keep theme data portable

Store only the validated effect identifier and supported settings in
`AnimatedBackgroundConfig`. Never serialize component source, executable code,
or arbitrary prompt text. Update parsers, defaults, schema, and focused
round-trip/fallback tests if the data shape changes. Preserve existing themes
and migration behavior.

## 5. Update and verify

- Add the effect to the dedicated **Themes → Backgrounds** page, not the Theme
  Builder controls. Preview it behind the existing sample schedule UI.
- Update React Bits attribution, [`themes.md`](./themes.md), and `changenotes.md`.
- Run `npm test` and `npm run build`. For Android, run
  `npm run android:sync` and build `assembleDebug`.
- Verify selection, disable/motion toggles, palette-following and overridden
  colors, persistence/import/export, reduced motion, cleanup, and the Android
  WebView. If the development browser lacks WebGL, verify the fallback there and
  report that live WebGL rendering still needs a capable browser/device test.
