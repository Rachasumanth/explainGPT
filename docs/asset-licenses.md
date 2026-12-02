# Asset licenses

Every third-party asset that ends up in `web/public` is listed here with where it came from and under what terms. Procedurally generated assets (equipment catalog, face expression clips) are our own work and need no entry.

## Purchased / acquired source art (Fab)

Both packs came from Fab and are covered by the Fab Standard License (`~/fab-3d models/Fab.pdf`, last updated 2024-10-01). In short: commercial and private use is fine, modifying and converting is fine, shipping them inside our app is fine, sharing with project collaborators is fine. Reselling or redistributing the assets on their own, free or paid, is not.

What that means for this repo:

- The raw archives (`*.unitypackage`, `fbx.zip`, textures, renders) never go into git. `assets-src/` is gitignored.
- The converted `teacher.glb` and `classroom.glb` are modified, resized derivatives that are part of the app. They are committed only because the repo is private. If the repo is ever made public, remove them from git and have CI run the conversion scripts against the archives instead.
- No credit is required by the license.

| Asset | Publisher | Source file | Converted output | License |
| --- | --- | --- | --- | --- |
| Mechanic Girl (character, rig, ARKit blendshapes) | Ida Faber | `unityassets_mechanicgirl.unitypackage`, `fbx.zip` | `web/public/models/teacher/teacher.glb` | Fab Standard License |
| Horror School Classroom (free) | Retro Style Games | `horrorschool_classroom_free.unitypackage` | `web/public/models/classroom/classroom.glb` | Fab Standard License |

The exact Fab listing URLs were not recorded with the downloaded files. Add them here from the Fab library page when convenient.

## Animation packs (open licenses)

Downloaded by `npm run anim:download -w tools` into `assets-src/anim` (gitignored). Only the retargeted clips are committed, as `web/public/anim/body_*.glb`.

| Pack | Author | URL | License | Zip SHA-256 |
| --- | --- | --- | --- | --- |
| Universal Animation Library (Standard) | Quaternius | https://quaternius.itch.io/universal-animation-library | CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/ | `cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724` |
| Universal Animation Library 2 (Standard) | Quaternius | https://quaternius.itch.io/universal-animation-library-2 | CC0 1.0 | `4008ea208a604773a2b2177d965f0f5d3195498b5bf838c3f5785d68e95f2a68` |
| KayKit Character Animations 1.1 | Kay Lousberg | https://kaylousberg.itch.io/kaykit-character-animations | CC0 1.0 | `65882f31f905ad2e953819648a59287cdeab8f623908d5ef701971d3758be20f` |

All three ship a `License.txt` that says CC0 1.0, and the itch pages list "Creative Commons Zero v1.0 Universal". Downloaded on 2026-12-01. CC0 needs no credit; the credit is here anyway.

Two notes:

- quaternius.com/license.html currently describes a "Quaternius Asset License (QAL) v1.0" that forbids redistributing assets, modified or not, as standalone assets. The three pack pages and the files inside the zips say CC0, so CC0 applies to what we used. If you add another Quaternius pack, read its own `License.txt` first.
- The Pro and Source tiers of the Universal Animation Library are paid. We only used the free Standard files.

Clips in `body_manifest.json` carry `license: "CC0-1.0"` when they come from a pack, and `"own work (explainGPT)"` when they are gestures authored in `tools/anim/gestures.mjs`. Authored clips still use the pack's idle or walk for legs, spine and breathing, so they are derived from a CC0 clip as well.

## Tools used at build time

These are dev dependencies of the scripts, not shipped in the app.

| Tool | Use | License |
| --- | --- | --- |
| FBX2glTF (npm `fbx2gltf`, Meta) | FBX to glTF conversion | BSD-3-Clause |
| glTF-Transform | glb editing and optimisation | MIT |
| sharp | texture resizing, webp encoding | Apache-2.0 |
| three.js | FBX morph target names, headless rendering, math in the retargeter | MIT |
| puppeteer | headless Chrome for screenshots and contact sheets | Apache-2.0 |
| zod | schema checks for catalog and manifests | MIT |
| vitest | tests | MIT |

## Fonts

| Font | Author | Source | License |
| --- | --- | --- | --- |
| Inter (variable) | The Inter Project Authors | npm package `@fontsource-variable/inter`, bundled by Vite so it is served from our own origin | SIL Open Font License 1.1 |
