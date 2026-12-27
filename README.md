# Arbre-o-matic Fan Chart (`arbre-o-matic-oaks`)

Genealogical fan chart (_éventail généalogique_) plugin for [OAKS v1](https://github.com/PeWu/oaks), ported from [Florian Cassayre's Arbre-o-matic](https://github.com/FlorianCassayre/Arbre-o-matic) (MIT).

![Arbre-o-matic Fan Chart screenshot](assets/screenshot.png)

## Plugin Manifest

Load this plugin in any OAKS v1 shell using its versioned manifest URL:

- **v0.1.12 manifest:** https://pewu.github.io/arbre-o-matic-oaks/v0.1.12/manifest.json

## Features

- **Concentric marriage rings:** Displays marriage dates and places between parent couples
- **Chronological spacing:** Optional time-weighted radial depths based on real birth-year intervals
- **11 color schemes:** Sex, Generation, Surname, Birth town, Birth region/country, Lifespan, Marriage age, Birth year, Occupation, Children count, and Classic monochrome
- **Adaptive SVG typography:** Curved arc labels for inner generations, radial labels for outer rings (2–10 generations), and automatic font-size fitting
- **Interactive exploration & exports:** Smooth pan and zoom, click to select, double-click or use the selection pill to re-root, localization in 15 languages, light/dark themes, and SVG/PNG/printable HTML exports
- **Zero-egress offline bundle:** Runs inside `<iframe sandbox="allow-scripts">` with zero external network requests

## Development

```bash
pnpm install
pnpm dev          # Launch OAKS Dev Shell at http://127.0.0.1:4173/
pnpm typecheck    # Strict TypeScript check
pnpm test         # Run Vitest unit tests
pnpm build        # Bundle dist/plugin.js & emit assembled dist/manifest.json
pnpm validate     # Validate dist/manifest.json schema, SHA-256 & 3 MB size budget
```

## Releases

Pushing a version tag matching `package.json#version` (for example `v0.1.0`) triggers `.github/workflows/release.yml`, which:

1. Formats, typechecks, tests, bundles (`oaks pack --manifest-out dist/manifest.json --bundle-url ...`), and validates `dist/plugin.js` and `dist/manifest.json`.
2. Attaches a GitHub Artifact Attestation (SLSA Build Provenance) via `actions/attest-build-provenance`.
3. Publishes an immutable versioned copy of `plugin.js` and `manifest.json` to GitHub Pages (`https://pewu.github.io/arbre-o-matic-oaks/<tag>/plugin.js`).

## License

MIT — see [LICENSE](LICENSE). Based on [Arbre-o-matic](https://github.com/FlorianCassayre/Arbre-o-matic) by Florian Cassayre (Copyright © 2019).
