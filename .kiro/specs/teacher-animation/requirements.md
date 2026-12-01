# Teacher animation requirements
Body clips are chosen by intent, not by file name. Intents and what they are for:
- `idle` standing relaxed, breathing, weight shifts (3+ variants, picked at random between lines)
- `open` welcome / open-armed greeting, wave
- `emphasize` beat gestures, one hand or two, chops
- `trace` pointing / drawing in the air / indicating a board or object
- `contrast` compare left and right hands, "on one hand"
- `question` asking the class, head tilt, shrug
- `expand` spreading arms to show something big
- `reassure` calm palms down, nodding
- `affirm` nodding, thumbs up, "exactly"
- `walk` locomotion (walk, turn left/right, stop)
- `think` hand to chin, looking up
Aim for roughly 60 to 80 body clips total, not thousands. Every clip has a manifest entry: `{ name, intent, duration, strokeTime, loop, source, license }`. `strokeTime` is the moment of the gesture peak so it can be aligned with a stressed word.

Source: open licensed (CC0 or CC-BY) packs only, for example Quaternius animation libraries, Kenney, CMU mocap converted. Retarget onto the character skeleton in a node script. Record every pack in `docs/asset-licenses.md` with URL and license.

Face: 52 ARKit blendshapes on the head mesh. Author expression clips procedurally (keyframe JSON, we write them ourselves) for: neutral, happy, curious, focused, amazed, empathetic, enthusiastic, skeptical, pondering, reassuring, warm_welcome, serious. 2 to 4 variants each, 1.5 to 4 s, loopable, with micro-motion. Plus: automatic blinking (random 2-6 s, 120 ms), eye saccades and look-at target (board, equipment, student), brow flashes on stressed words.

Lip sync: map speech to 9 mouth shapes (sil, PP, FF, TH, DD, kk, CH, SS, aa/E/I/O/U groups) driving jawOpen, mouthFunnel, mouthPucker, mouthClose etc. Text-driven viseme timeline estimated from words and the SpeechSynthesis boundary events, smoothed at 60 fps.

Blending: crossfade 0.2 s, upper-body-only overlay layer for gestures while walking, additive face layer on top of lip sync.
