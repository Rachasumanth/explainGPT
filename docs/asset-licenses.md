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

Clips in `body_manifest.json` carry `license: "CC0-1.0"` when they come from a pack, and `"own work (explainGPT)"` when they are gestures authored in `tools/anim/gestures.mjs` or `library-gestures.mjs`. Authored clips still use a pack's idle or walk for legs, spine and breathing, so they are derived from a CC0 clip as well.

Face clips in `face_manifest.json` carry `license: "own work (explainGPT)"`. All 127 library clips and the base clips are authored in code under `tools/face/`. No face data set, video or motion capture was downloaded. Some clip names in `clip-library.json` mention data sets (RAVDESS, EmoTalk, eNTERFACE, a keyframe face set), and those names are only labels. No weights from them are used.

## Motion capture (body library)

Downloaded by `npm run anim:download -w tools` (`tools/download-mocap.mjs`) into `assets-src/anim/bandai` and `assets-src/anim/cmu` (both gitignored). Only the retargeted clips are committed, inside `web/public/anim/pack_*.glb`. Every clip in `body_manifest.json` records its source and license, the `license` field is one of the four values below.

| Source | Where | License | `license` in the manifest | Clips |
| --- | --- | --- | --- | --- |
| Bandai Namco Research Motion Dataset 1 and 2 (Bandai Namco Research Inc.) | https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset, commit `74ead3ba1ae4696404e6086233779f60de8bf9ef` | CC BY-NC 4.0, https://creativecommons.org/licenses/by-nc/4.0/ (the `LICENSE` file of each dataset folder) | `CC-BY-NC-4.0` | 25 |
| CMU Graphics Lab Motion Capture Database | http://mocap.cs.cmu.edu, 36 trials, listed below | "free for all uses", see the terms below | `CMU-mocap (free for all uses, no direct resale)` | 41 |
| Quaternius Universal Animation Library 1 and 2, KayKit Character Animations | see the table above | CC0 1.0 | `CC0-1.0` | 62 |
| Gestures written for explainGPT (`tools/anim/gestures.mjs`, `library-gestures.mjs`) | this repo | own work | `own work (explainGPT)` | 142 |

Authored clips are keyframed arm, head and leg poses played over a retargeted CC0 or Bandai/CMU base clip, which `source` names.

### Bandai Namco Research Motion Dataset (CC BY-NC 4.0)

Attribution: Bandai Namco Research Inc., "Bandai-Namco-Research-Motiondataset-1" and "-2", https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset, licensed under CC BY-NC 4.0. Changes: the BVH skeleton was retargeted onto the teacher character, clips were cut to a window, turned to face forward, played in place and in some cases mirrored. Paper: Kobayashi et al., "Motion Capture Dataset for Practical Use of AI-based Motion Editing and Stylization", arXiv:2306.08861.

**NonCommercial.** CC BY-NC 4.0 does not allow commercial use. The 25 clips are the ones whose manifest `license` is `CC-BY-NC-4.0` (names starting `bandai_dataset_` plus `walk`, `gesture_open_welcome`, `gesture_small_pinch_right` and `gesture_expand_width`). If explainGPT is ever offered commercially, take them out of the library first. The earlier clause TA-3 allowed only CC0 and CC-BY packs, TA-17 added this dataset on purpose.

### CMU Graphics Lab Motion Capture Database

Terms from the database FAQ: "This data is free for use in research projects. You may include this data in commercially-sold products, but you may not resell this data directly, even in converted form." The clips ship inside the app, which is not reselling the data on its own, but do not publish `pack_*.glb` as a standalone download. Acknowledgement the database asks for: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."

Trials used (subject_trial): 01_02 01_04 01_09 01_12 02_06 05_02 05_11 13_09 13_17 13_19 13_29 13_30 13_31 14_06 42_01 49_06 49_18 49_19 49_20 62_18 75_02 75_03 75_06 77_04 77_17 77_18 79_18 85_01 85_04 85_05 88_02 90_12 90_16 90_18 139_18 140_03.

### Not used

Mixamo and any other source that needs a login or forbids redistribution (TA-18).

## Lighting environment (HDRI)

| Asset | Author | URL | License | File | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| Small Empty Room 1, 1k `.hdr` | Sergej Majboroda | https://polyhaven.com/a/small_empty_room_1 | CC0 1.0 (Poly Haven) | `web/public/env/small_empty_room_1_1k.hdr` (1.5 MB) | `b3e042c4a650370c383699f61f65fcca4f037af32660994dafa61fbb257a4b52` |

Downloaded from `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/small_empty_room_1_1k.hdr` on 2026-12-02. It is an office with a window and a curtain, so it reads as daylight indoors. The scene rotates it at load so its brightest area sits at the classroom window.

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

## Voice

The teacher's local voice runs in a separate Python process (`voice/`, started with `npm run voice`). Nothing below is bundled into `web/public` or the browser build. The model is downloaded on first start into `voice/models/`, which is gitignored, and checked against the SHA-256 pinned in `voice/voice_service/models.py`.

| Item | Source | License | SHA-256 |
| --- | --- | --- | --- |
| Voice `en_GB-jenny_dioco-medium` ("Jenny (Dioco)", female, British English, 22.05 kHz) | https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/jenny_dioco/medium, trained on https://github.com/dioco-group/jenny-tts-dataset | Jenny dataset license: commercial use is allowed, and the voice must be credited as "Jenny" or "Jenny (Dioco)" wherever it speaks. No other restrictions. | onnx `62ba183a504cfcd8816ec1b50ee856ed318ccc9dd22fd0bedd7d839c95dfa20e`, json `2d28804145e37cf6b277d17417769a2c84f6e4157273678dfe495240cc6e00e9` |
| piper-tts (Python package, runs the model) | https://github.com/OHF-Voice/piper1-gpl, PyPI `piper-tts` | GPL-3.0-or-later. It runs only as a separate local process that talks to the app over HTTP, so the app code stays MIT. | n/a |
| onnxruntime, onnx, numpy | PyPI | MIT, Apache-2.0, BSD-3-Clause | n/a |

The model card for `amy` points at a dataset without a clear license and `hfc_female` is CC BY-NC-SA, so neither is used.

## Promo video

Built by `npm run video -w tools` into `media/`. Source files stay in `assets-src/video/` (gitignored).

| Item | Source | License | Notes |
| --- | --- | --- | --- |
| Music bed "Calm Ambient 3 (Lifewave 2k)", The Cynic Project | https://opengameart.org/content/calm-ambient-3-lifewave-2k, file `006_lifeWave2k_0.mp3` | CC0 1.0 | SHA-256 `f6a796483aee743d72fd9abd44002694246bb3a7977239abbace2a56a0d344ce`, checked on every build. Cut to the video length, faded in and out, ducked under the narration. CC0 needs no credit, the credit is here anyway. |
| Narration voice "Sarah", ElevenLabs premade voice, model `eleven_multilingual_v2` | https://elevenlabs.io | Generated audio from our own ElevenLabs account, used under its terms of service | The key lives in `.env.local` as `ELEVENLABS_API_KEY`, never in the repo. Mp3s are cached by text hash in `assets-src/video/audio/`. |
| Footage | Captured from the running app in dev capture mode | Our own work, plus the third-party assets already listed above (classroom, teacher, animation clips, Inter) | Lessons are recorded fixture directions (`tools/video/fixtures/lessons.mjs`). The telemetry line in the app reads `recorded`, not a provider name. |
