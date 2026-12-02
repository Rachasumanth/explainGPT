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
