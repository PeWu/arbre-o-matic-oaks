# Changelog

## [0.1.12] - 2026-12-27

- Add 12 new languages (15 total) across the interface, manifest metadata, printable exports, and plugin descriptions.
- Clean up plugin description wording and formatting.

## [0.1.11] - 2026-12-23

- Fix the oversized focus blob on clicked and keyboard-focused fan wedges by replacing the CSS outline with a crisp curved non-scaling focus ring.
- Switch the selected wedge ring to a neutral border with a soft translucent halo using the shared OAKS selection theme tokens.
- Upgrade to @oaksjs/plugin 0.1.10.

## [0.1.10] - 2026-12-22

- Upgrade to @oaksjs/plugin 0.1.9 and @oaksjs/devtools 0.3.4, and decouple init readiness from data fetches.
- Keep the center of chronological fans in view and remove inactive buttons from SVG and print exports.
- Use neutral colors for missing family counts and keep the selection bar clear of touch controls.

## [0.1.9] - 2026-12-21

- Upgrade to `@oaksjs/plugin` 0.1.8 to restore wedge click and double-click interactions in real browsers

## [0.1.8] - 2026-12-21

- Resolve names for selected relatives outside the current ancestor fan so the selection bar shows their real name
- Hide the selection bar when the root person is selected, clear it immediately while re-rooting, and keep keyboard Enter re-rooting in sync
- Sanitize custom export background colors, adapt chart ink for both light and dark export backgrounds, and honor custom print titles
- Standardize the Fit toolbar label, improve birth-year gradient contrast in light mode, and update to the latest OAKS plugin chrome

## [0.1.7] - 2026-12-20

- Migrate pan/zoom viewport to `createSvgViewport` from `@oaksjs/plugin@^0.1.6` and drop `d3-zoom`
- Guard auto-mount via `autoMountPlugin` and prefix `<textPath>` IDs per render so detached exports never collide with live SVG IDs
- Preserve user zoom on cosmetic setting changes, ignore pan-drag click releases, clear stale notices on `not-found`, and fix `setRoot` deduplication while loading
- Validate export format up front, derive export filenames from the active hierarchy, add `--bundle dist/plugin.js` to `validate`, and expand unit tests

## [0.1.6] - 2026-12-20

- Fix false-positive partial-dataset banner on eager local GEDCOM sources via `isPartialSubgraph` from `@oaksjs/plugin@^0.1.5`
- Refresh SVG wedge `aria-label` attributes on locale changes, set `aria-pressed` on selected wedges, and fix `setRoot` retry after `not-found`
- Improve narrow-pane `fitToViewport` zoom range, light-background export contrast from dark mode, 10-generation text auto-fit performance, date range formatting, and dark-mode wedge hover
- Adopt `mergeSettings`, add Polish and French plugin READMEs, and expand DOM and `createMockPluginHost` protocol tests

## [0.1.5] - 2026-12-20

- Add keyboard navigation (`Tab`/`Enter`/`Space`) on fan wedges, in-place selection overlay, and dark-mode gradient palettes
- Fix dark-mode `print-html`/`svg` export legibility and narrow-pane selection pill overlap with the zoom toolbar
- Adopt `@oaksjs/plugin@^0.1.4` helpers, partial-source notice banner, localized `N.N.` fallback, and expanded Vitest tests

## [0.1.4] - 2026-12-20

- Mount viewport inside `#app` instead of replacing `document.body`
- Promote color scheme into the primary settings so it appears in host quick-settings bars

## [0.1.3] - 2026-12-19

- Switch the `generations` setting from dropdown select to a numeric stepper (`type: 'number'`).
- Align CSS tokens with `--oaks-*`, set `color-scheme`, and add `:focus-visible` outlines on viewport controls.

## [0.1.2] - 2026-12-17

- Polish English, Polish, and French UI copy, docs, and manifest

## [0.1.1] - 2026-12-16

- Add Polish title and description to the plugin manifest
- Update Polish re-root button label to "Pokaż drzewo dla tej osoby"

## [0.1.0] - 2026-12-15

- Initial standalone OAKS v1 release ported from Florian Cassayre's Arbre-o-matic fan chart
- Supports concentric marriage rings, chronological time-weighted spacing, 11 color schemes, 180°–360° fan angles, 2–10 generations, smooth pan and zoom, EN/PL/FR localization, light/dark themes, and SVG/PNG/printable HTML exports
