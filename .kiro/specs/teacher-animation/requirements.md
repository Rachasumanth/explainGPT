# Teacher animation requirements

Notation: EARS. Pipeline notes are in `docs/animation-pipeline.md`.

## Body

- **TA-1** WHEN the lesson engine asks for a gesture THE SYSTEM SHALL pick a body clip by intent (`idle`, `open`, `emphasize`, `trace`, `contrast`, `question`, `expand`, `reassure`, `affirm`, `walk`, `think`) and SHALL NOT select clips by file name.
- **TA-2** WHEN the body manifest is built THE SYSTEM SHALL contain 60 to 80 clips, each with `name`, `intent`, `duration`, `strokeTime`, `loop`, `source` and `license`.
- **TA-3** WHEN a clip comes from a downloaded pack THE SYSTEM SHALL use only CC0 or CC-BY packs and SHALL record the pack, URL and license in `docs/asset-licenses.md`.
- **TA-4** WHEN a clip is retargeted THE SYSTEM SHALL map source bones to the character skeleton through the bone map and WHEN a bone has no mapping THE SYSTEM SHALL report it and fail the build.
- **TA-5** WHEN a gesture has a stressed word THE SYSTEM SHALL start the clip so that `strokeTime` lands on that word.
- **TA-6** WHEN the clip changes THE SYSTEM SHALL crossfade for 0.2 seconds, and WHILE the teacher walks THE SYSTEM SHALL play gestures on an upper-body overlay layer.
- **TA-7** WHEN no gesture is requested THE SYSTEM SHALL pick a random idle variant between lines and SHALL NOT repeat the same variant twice in a row.

## Face

- **TA-8** WHEN the lesson sets an emotion THE SYSTEM SHALL play an expression clip for it, from `neutral`, `happy`, `curious`, `focused`, `amazed`, `empathetic`, `enthusiastic`, `skeptical`, `pondering`, `reassuring`, `warm_welcome`, `serious`, with 2 to 4 variants each of 1.5 to 4 seconds.
- **TA-9** WHEN the face is idle THE SYSTEM SHALL blink at random intervals of 2 to 6 seconds for about 120 ms and move the eyes with small saccades.
- **TA-10** WHEN the teacher looks at the board, equipment or student THE SYSTEM SHALL turn the eyes and head toward that target.
- **TA-11** WHEN a stressed word is spoken THE SYSTEM SHALL flash the brows.
- **TA-12** WHEN speech plays THE SYSTEM SHALL drive mouth shapes from a text-based viseme timeline aligned to speech boundary events, smoothed at 60 frames per second, and add the expression clip on top as an additive layer.
- **TA-13** WHEN a blendshape name in a clip is missing from the head mesh THE SYSTEM SHALL skip that channel and keep playing.
- **TA-14** WHEN two expression clips overlap THE SYSTEM SHALL clamp every blendshape weight to 0..1.

## Full clip library

`clip-library.json` in this folder is the list to reproduce: 197 body clips and 127 face clips, each with an exact `name`, a `description` of the motion, `category`, `intent` (body) or `emotion` and `teacherEmotion` (face), `duration`, `strokeTime` (body) and `keywords`. These clauses replace TA-2's 60 to 80 clip range.

- **TA-15** WHEN the body library is built THE SYSTEM SHALL contain every body clip in `clip-library.json` with the same name, category and intent, a duration within 15% of the listed one, and a motion that matches the description.
- **TA-16** WHEN the face library is built THE SYSTEM SHALL contain every face clip in `clip-library.json` with the same name, emotion and teacherEmotion and a duration within 15%. Names with `_k1_`, `_k2_`, `_k3_` and `_full_` are the onset, apex, release and full arc of the same expression. Different `subject_NN` values are distinct variations (intensity, asymmetry, timing), not copies.
- **TA-17** WHEN a body clip is marked `bandai-namco-motion-dataset` THE SYSTEM SHALL retarget it from the Bandai Namco Research Motion Dataset (GitHub, CC BY-NC 4.0, attribution in `docs/asset-licenses.md`). WHEN a clip is marked `open-mocap-or-authored` THE SYSTEM SHALL use an openly licensed source (CC0, CC-BY, or the CMU Graphics Lab Motion Capture Database) or author it with keyframes, and WHEN a clip is marked `authored` THE SYSTEM SHALL author it. Each manifest entry SHALL record its real source and license.
- **TA-18** WHEN a source requires a login or forbids redistribution (for example Mixamo) THE SYSTEM SHALL NOT use it.
- **TA-19** WHEN clips are packaged THE SYSTEM SHALL bundle them into packs (about 12 to 18 body packs by category, about 8 to 12 face packs) so the app makes tens of requests instead of hundreds, keep the always-needed idle and core teacher clips in the first pack, and load the other packs on demand.
- **TA-20** WHEN `teacher.perform({ bodyQuery })` is called THE SYSTEM SHALL score clips by keyword overlap with name, description and keywords, prefer the category implied by the context (seated, dance, greeting), load the pack if needed, and play the best match, and WHEN `hold` is true THE SYSTEM SHALL loop it until the next request.
- **TA-21** WHEN an emotion is set THE SYSTEM SHALL pick a face clip whose `teacherEmotion` matches and blend it as the additive expression layer.
- **TA-22** WHEN the library loads THE SYSTEM SHALL keep total body pack size under 25 MB and face packs under 6 MB.

## Start pose and hand travel

- **TA-23** WHEN the teacher model has loaded and no clip pack has arrived THE SYSTEM SHALL show the teacher in the first frame of `idle_relaxed` (`start_pose.json`), with both upper arms within 15 degrees of straight down, and WHEN the file is missing THE SYSTEM SHALL keep the model's own pose and list the file in `failedClips`.
- **TA-24** WHEN the body library is built THE SYSTEM SHALL move a hand at least 60 cm in every dance clip, 25 cm in every lesson walk and 15 cm in every other lesson gesture, talk gesture and greeting clip, measured as the largest distance between two of 12 evenly spaced hand positions, except clips listed by name in `tools/test/hand-travel.test.mjs` as a nod, head turn, bow or held pose.
- **TA-25** WHEN a clip is marked `loop` and is one of the two dance loops THE SYSTEM SHALL end within 3 cm of where it starts for hands, head and feet.

