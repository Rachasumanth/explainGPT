# Lighting and rendering

Code is in `web/src/scene/`. The spec is `.kiro/specs/cinematic-lighting/`.

## What draws a frame

1. `contact-shadows.ts` renders the teacher and the equipment into two small depth targets (one under the teacher, one on the demo table), blurs them, and lays them on the floor as decals. Every other frame.
2. `post.ts` runs one chain: scene (4x MSAA, half float) -> GTAO -> bloom -> `OutputPass` (tone mapping and sRGB) -> SMAA. If the chain cannot be created the scene renders straight to the canvas.
3. `?post=0` forces the direct path. Useful to tell a lighting problem from a post problem.

## Lights

`lighting.ts` holds the rig, `lighting-presets.ts` holds the data.

- Image based light from `web/public/env/small_empty_room_1_1k.hdr` (CC0, see `asset-licenses.md`), prefiltered with PMREM in `environment.ts`. The HDRI is rotated so its brightest area lands on the classroom window.
- Three directional lamps (key, fill, rim). Their angles are relative to the camera's view direction, so every shot gets a key from the camera's left, a fill from its right and a rim from behind the subject. The focus point is whichever of teacher, table or board is nearest the middle of the view. Focus and heading are smoothed so a handheld drift does not make shadows crawl.
- Only the key casts shadows. The shadow map covers a box around the focus (1.1 to 4.5 m half-width) with `PCFShadowMap`. r187 removed `PCFSoftShadowMap`, `shadow.radius` softens the edge instead. Walls, floor, ceiling, doors and windows (pack objects named `A<number>...`) do not cast, because the key lamp sits outside the room.
- Presets are exactly `LIGHTING_PRESETS` from `backend/src/lib/direction.ts`. `scene.setLighting(preset)` blends colour, intensity, angles, HDRI level and exposure over one second. `setMood(emotion)` still multiplies the key lamp's colour and intensity on top.

## Tone mapping

Khronos PBR Neutral. ACES crushed the board's dark blue (the board material has `toneMapped: false`, which only counts when rendering directly), and AgX washed the room out. If you change it, look at the board and the teacher's face in `?post=0` and in the default path.

## Quality tiers

`quality.ts`. One fps sample per second. Two slow samples in a row step down, a run of fast ones steps up (the wait doubles after a raise that was followed by a drop).

| Level | Name | Change |
| --- | --- | --- |
| 0 | high | everything on, 2048 shadow map |
| 1 | no ssao | GTAO off |
| 2 | no ssao or bloom | bloom off |
| 3 | low shadows | 1024 shadow map, 128 px contact shadows |
| after 3 | `scaled Nx` | pixel ratio drops 0.15 per step down to 0.5 |

Recovery goes the other way: pixel ratio first, then shadows, bloom, SSAO. `scene.stats.tier` has the label. `?tier=N` pins a level and `?pr=X` pins the pixel ratio, both turn the adaptive stepping off (screenshots use this).

## Materials

`materials.ts`.

- Skin (`MAT_BODY`, `MAT_HEAD`, `MAT_CARUNCLE`): physical material with a warm sheen.
- Hair: physical material, alpha-to-coverage on the cut-out, faint warm sheen. Do not raise the sheen much, it turns the brown to gold.
- Cornea: black and additive. At 12 % white opacity it blended into a milky film over the iris in the half-float chain, hiding the eye colour.
- Window glass: smooth, and its glow follows the preset (`window` in the preset data).
- Equipment: glass-like materials stay glossy and out of the depth buffer, metals are kept metallic. Done in `index.ts` the first time an item appears, because items clone their materials.

## Screenshots

Headless Chrome uses software GL, so judge the look, not the speed. A full-quality frame takes several seconds there. `?pr=1` keeps the quality fixed.
