# Teacher animation pipeline

Everything here is under `tools/` and writes to `web/public/anim/`.

```
npm run anim:download -w tools     # CC0 packs into assets-src/anim (needs network)
npm run anim:retarget -w tools     # body_*.glb + body_manifest.json
npm run face -w tools              # face_*.json + face_manifest.json
npm run anim:sheet -w tools        # contact sheet of every body clip at its stroke time
```

`npm run convert:character -w tools` has to run first, because the retargeter reads `web/public/models/teacher/teacher.glb`.

## Body clips

73 clips across the eleven intents (see `body_manifest.json`). Entry shape:

```json
{ "name": "trace_point_forward_r", "intent": "trace", "duration": 2.6, "strokeTime": 1.2, "loop": false,
  "source": "authored for explainGPT on top of ...", "license": "own work (explainGPT)", "file": "body_trace_point_forward_r.glb" }
```

`file` is an addition to the fields in the spec, and walk clips have an optional `speed` (ground speed in m/s on the teacher, measured from the root-motion version of the pack clip) so the controller can match stride to travel.

Each glb holds flat bone nodes and one animation. Tracks are named after teacher bones, so `AnimationMixer` binds them to the loaded `teacher.glb` by node name. Rotation tracks use linear interpolation, keyed at 30 fps and thinned to 0.2 degrees. Pelvis translation is included, root motion is not.

| Intent | Clips | From packs | Authored |
| --- | --- | --- | --- |
| idle | 5 | idle_relaxed (+mirror), idle_a, idle_b (+mirror) | none |
| open | 5 | open_wave, open_wave_left, open_call | open_arms_welcome, open_wave_small |
| emphasize | 13 | talk (full, three windows, three mirrored), interact, use_item | chop_r, beat_both, beat_r, beat_l |
| trace | 9 | none | point forward / up / side (both hands), underline, circle, present with both hands |
| contrast | 5 | none | left_right, right_left, balance, split, one_hand |
| question | 5 | none | shrug, tilt, ask_class (both hands), wonder |
| expand | 6 | none | wide, up, open_palms, grow, circle, sweep |
| reassure | 5 | none | palms_down, press, nod, hand_chest, open_hands |
| affirm | 6 | affirm_yes, affirm_cheer | nod, nod_big, thumbs_up (both hands) |
| walk | 10 | walk_formal (+slow), walk_casual, walk_a/b/c, walk_backwards | turn_left, turn_right, stop |
| think | 4 | none | chin (both hands), look_up, fold_tilt |

The free packs have no pointing, spreading, palms-down or hand-to-chin motion, so those intents are authored. 47 of the 74 clips are authored, 27 come straight from the packs (some mirrored or cut).

## How retargeting works

`tools/anim/retarget.mjs`. The two rigs have different bone axes and rest poses (the packs rest in a T-pose, the teacher in an A-pose), so local rotations cannot be copied. Instead:

1. Put both skeletons in the same canonical pose (`canonicalPose`). Every mapped bone with a mapped child is turned by the shortest rotation until it points along its canonical direction in the character frame: arms along the shoulder line, spine and neck up, legs down. The roll from the rest pose is kept. Hands, fingers, feet and the head keep their rest orientation relative to the nearest turned ancestor. Feet are left out on purpose, the ankle to toe line is not level on a flat foot and differs per rig.
2. The offset of a bone is `inv(sourceCanonical) * teacherCanonical`. It depends on the two rest poses only, never on a frame of any animation. (Before this the offset was taken against the first frame of the source idle, so every idle reproduced the teacher's own A-pose. See `.kiro/specs/bugfix-teacher-a-pose/`.)
3. At time t the teacher bone's world rotation is the source bone's world rotation times its offset. Local rotations are solved top-down on the teacher skeleton. Bones without a source (extra spine bones, neck_02, twist bones, metacarpals) take a `between` rule or keep their rest rotation. Maps are in `tools/anim/bone-map.mjs`.
4. Pelvis translation is the source pelvis movement from its rest position, scaled by the hip height ratio.
5. `carryArms`: the pack idles hold the upper arms 25 to 45 degrees away from the body, which still reads as an A-pose on this slim character. The angle from straight down is scaled by 0.35 below 45 degrees and the scale returns to 1 at 95 degrees, so raised arms are untouched. The arm turns rigidly about the shoulder, so the elbow bend and hand pose stay. This replaces the fixed 6 and 16 degree pulls.
6. `plantLegs` (clip option `neutralLegs`): the UAL idle stands with one foot 40 cm ahead of the other. Standing clips built on it (idle, talk, authored gestures) use the teacher's own standing legs and a fixed pelvis position, hips and spine keep the source motion.

Mirroring reflects the world-space delta across the YZ plane and swaps left and right bones.

`strokeTime` is when the hands or head are furthest from where they started, relative to the chest. For idle and walk it is half the duration.

## Authored gestures

`tools/anim/gestures.mjs` lists keyframes of arm directions in the character frame (`out`, `up`, `fwd`), wrist roll, finger shape (`relaxed`, `flat`, `point`, `thumbs_up`), head angles and shoulder shrug. `tools/anim/author.mjs` solves them on top of a retargeted idle or walk, blending each arm in by a weight, so legs, spine and breathing stay motion-captured. `mirror: true` plays the right-hand keys on the left arm.

Finger curl uses local Z on this rig and wrist roll sign was set by looking at renders (`-80` puts the thumb up for the right hand).

## Face

`tools/face/generate.mjs` from `tools/face/expressions.mjs`. 37 clips: 12 expressions with 2 to 3 variants each (1.5 to 4 s), a 120 ms blink, and five brow flashes. Clips are JSON, one file each:

```json
{ "name": "happy_bright", "duration": 3, "loop": true, "additive": false, "fps": 10, "tracks": { "mouthSmileLeft": { "times": [0, 0.5], "values": [0.54, 0.53] } } }
```

- Weights are ARKit names from `blendshapes.json`. Writing a name the head does not have fails the build.
- Micro-motion is a sum of two sines with whole cycles per clip, so loops have no seam.
- Blink and brow flashes are `additive: true`. Expressions are not; the controller layers lip sync and the additive clips on top.
- `face_manifest.json` also carries runtime parameters: blink interval (2 to 6 s), saccade timing, look-at mapping from yaw/pitch to `eyeLook*` weights, and which channels the lip sync owns while speaking.

The scheduler that picks blink times, runs saccades, aims the eyes and fires brow flashes on stressed words belongs to the web app (`TeacherController`). It is not written yet.

## Known limits

- Authored gestures were checked by rendering stills (`npm run anim:sheet`), not by watching them move. Timing and easing are untuned.
- Foot contacts are not corrected, so a retargeted walk can slide slightly if the controller speed does not match `speed`.
- Hair bangs cover the brows on the teacher model, so brow expressions are subtle on screen.
- Poses were not checked for hand-body intersections in every clip.
