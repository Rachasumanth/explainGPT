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

## Tools used at build time

These are dev dependencies of the scripts, not shipped in the app.

| Tool | Use | License |
| --- | --- | --- |
| FBX2glTF (npm `fbx2gltf`, Meta) | FBX to glTF conversion | BSD-3-Clause |
| glTF-Transform | glb editing and optimisation | MIT |
| sharp | texture resizing, webp encoding | Apache-2.0 |
| three.js | FBX morph target names, headless rendering | MIT |
