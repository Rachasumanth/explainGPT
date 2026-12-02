# Teacher animation pipeline

Everything here is under `tools/` and writes to `web/public/anim/`.

```
npm run anim:download -w tools     # CC0 packs, the Bandai Namco dataset and the CMU trials into assets-src/anim (needs network)
npm run anim:retarget -w tools     # pack_*.glb + body_manifest.json, about 40 s
npm run face -w tools              # face_*.json + face_manifest.json
npm run anim:sheet -w tools        # contact sheet of every body clip at its stroke time (add -- --triple for first, stroke, last, -- --strip=12 for a filmstrip per clip, -- --side for a camera at the character's left)
node anim-survey.mjs cmu:13_11 bandai:1/walk_normal_002 ual1:Idle_Loop    # frames across source clips, to choose a window
```

`npm run convert:character -w tools` has to run first, because the retargeter reads `web/public/models/teacher/teacher.glb`. `node retarget-anim.mjs --only=a,b` builds just those clips into `assets-src/anim-preview`, `web/public` stays as it is (add `--force-manifest` to get a manifest there, which `anim-sheet.mjs --manifest` needs). Render a filmstrip of the result with `node anim-sheet.mjs --manifest ../assets-src/anim-preview/body_manifest.json --match='^name$' --strip=12 --cols=12`.

## Body clips

270 clips: the 73 lesson clips the lesson engine picks by intent (`category: "lesson_core"`) and the 197 clips of `.kiro/specs/teacher-animation/clip-library.json` (TA-15 to TA-22). Entry shape, one per clip in `body_manifest.json`:

```json
{ "name": "gesture_open_welcome", "intent": "open", "duration": 2.67, "strokeTime": 0.92, "loop": false,
  "source": "Bandai Namco Research Motion Dataset, dataset-2_wave-right-hand_masculine_012, 2.1-4.8 s, retargeted",
  "license": "CC-BY-NC-4.0", "file": "pack_core.glb", "pack": "core", "category": "core_teacher",
  "description": "Wave Right Hand Confident", "keywords": "wave right hand confident greet welcome ...",
  "fit": "good", "lesson": true, "upright": true, "armsDown": true }
```

- `file` is the pack, `name` is also the name of the animation inside it. Walk clips have an optional `speed` (ground speed in m/s on the teacher, measured from the root-motion version of the pack clip) so the controller can match stride to travel.
- `fit` says how close the motion is to the description: `good`, `approx` (same kind of motion, other details: no prop, other style, a stand-in) or `weak` (loosely related). Weak clips are kept for a direct request ("lie down") and never picked for a lesson.
- `lesson` marks the clips the lesson may pick by intent and idle. It is true for upright clips of the lesson core, the core teacher, talk gesture and conversational categories that are not weak and not about violence, panic, props or locomotion (see `lessonClip` in `tools/retarget-anim.mjs`). `upright` and `armsDown` are measured on the built clip (`tools/anim/clip-stats.mjs`), idle variants need both.

Each pack is a glb with flat bone nodes and one animation per clip. Tracks are named after teacher bones, so `AnimationMixer` binds them to the loaded `teacher.glb` by node name. Rotation tracks use linear interpolation, keyed at 30 fps and thinned to 0.2 degrees. Pelvis translation is included, root motion is not.

| Pack | Holds | Loaded |
| --- | --- | --- |
| `core` | every idle clip, library category `core_teacher` | first, alone, the idle starts when it arrives |
| `lesson_gestures`, `lesson_walk` | the lesson clips by intent, the walk clips | right after core |
| `conversational_1..3`, `daily_1..3`, `locomotion_1..2`, `idle_posture`, `seated`, `talk_gesture`, `greeting`, `reaction_dance` | the library categories, big ones split | when a clip from the pack is asked for (`teacher.ensureClip`) |

16 packs, 20.5 MB of the 25 MB budget (TA-22).

### Sources of the library

`tools/anim/library-map.mjs` has one recipe per library clip:

| Recipe | Source | Clips |
| --- | --- | --- |
| `bn` | Bandai Namco dataset (BVH, `tools/anim/bvh.mjs`) | 25 |
| `cm` | CMU trials (ASF and AMC, `tools/anim/amc.mjs`), window chosen by `tools/anim/windows.mjs` (`jump`, `active`, `calm` or seconds) | 41 |
| `pk` | Quaternius and KayKit packs | 36 |
| `au`, `ex` | gestures keyframed on a retargeted base clip: `library-gestures.mjs` (83) and the earlier `gestures.mjs` (12) | 95 |

Mocap sources (`ctx.mocap`) differ from the pack rigs in four ways. They are turned to face +Z at the start of the window, played in place (horizontal root motion is dropped), kept on the floor by the lowest foot joint, and the arm carriage correction is off because they are real people, not game rigs. Bandai files share one skeleton and one reference pose (`BANDAI_REF` in `anim/context.mjs`, a frame with both feet flat), CMU skeletons are per subject and rest in the ASF zero pose.

A clip whose source is a little short is slowed down (at most 0.87x), a source that is much shorter is looped. `build` fails a clip whose duration ends more than 15% from the library value.

## How retargeting works

`tools/anim/retarget.mjs`. The two rigs have different bone axes and rest poses (the packs rest in a T-pose, the teacher in an A-pose), so local rotations cannot be copied. Instead:

1. Put both skeletons in the same canonical pose (`canonicalPose`). Every mapped bone with a mapped child is turned by the shortest rotation until it points along its canonical direction in the character frame: arms along the shoulder line, spine and neck up, legs down. The roll from the rest pose is kept. Hands, fingers, feet and the head keep their rest orientation relative to the nearest turned ancestor. Feet are left out on purpose, the ankle to toe line is not level on a flat foot and differs per rig.
2. The offset of a bone is `inv(sourceCanonical) * teacherCanonical`. It depends on the two rest poses only, never on a frame of any animation. (Before this the offset was taken against the first frame of the source idle, so every idle reproduced the teacher's own A-pose. See `.kiro/specs/bugfix-teacher-a-pose/`.)
3. At time t the teacher bone's world rotation is the source bone's world rotation times its offset. Local rotations are solved top-down on the teacher skeleton. Bones without a source (extra spine bones, neck_02, twist bones, metacarpals) take a `between` rule or keep their rest rotation. Maps are in `tools/anim/bone-map.mjs`.
4. Pelvis translation is the source pelvis movement from its rest position, scaled by the hip height ratio.
5. `carryArms`: the pack idles hold the upper arms 25 to 45 degrees away from the body, which still reads as an A-pose on this slim character. The angle from straight down is scaled by 0.35 below 45 degrees and the scale returns to 1 at 95 degrees, so raised arms are untouched. The arm turns rigidly about the shoulder, so the elbow bend and hand pose stay. This replaces the fixed 6 and 16 degree pulls.
6. `plantLegs` (clip option `neutralLegs`): the UAL idle stands with one foot 40 cm ahead of the other. Standing clips built on it (idle, talk, authored gestures) use the teacher's own standing legs and a fixed pelvis position, hips and spine keep the source motion.

7. `armSwing` (`anim/arm-swing.mjs`, clip option `swing`): step 5 also flattens the arm swing of a walk to 7 to 9 cm. The walks that use it (`walk_formal*`, `walk_casual`, `walk_c`, `walk_backwards`, `walk_turn_*`) swing each arm about the shoulder in step with the opposite thigh (read from the thigh the clip already has, so the phase is right for any walk), open the elbow 75 percent towards straight (the formal walk holds the forearms folded across the belly) and bend it a little more as the arm comes forward. Hand travel goes from 8 cm to about 50 cm.

Mirroring reflects the world-space delta across the YZ plane and swaps left and right bones.

`strokeTime` is when the hands or head are furthest from where they started, relative to the chest. For idle and walk it is half the duration.

## Start pose

`teacher.glb` rests in an A-pose, with the upper arms about 40 degrees from straight down, and the first clip pack is about 1.8 MB. So that the teacher never shows the rest pose while it loads, the build also writes `web/public/anim/start_pose.json` (about 3 KB): frame 0 of `idle_relaxed`, one local quaternion per bone plus the pelvis position. `web/src/scene/teacher.ts` fetches it next to `teacher.glb` and `scene/start-pose.ts` applies it before the teacher is added to the scene. Frame 0 of the idle is the same pose, so the hand over to the clip does not pop. Upper arms measured in the running app with the core pack held back: 8.6 and 10.1 degrees from down. If the file is missing the teacher shows the model's own pose and `failedClips` lists `start_pose.json`.

## Hand travel

A gesture or dance that does not move its hands does not read on screen. `anim/hand-travel.mjs` measures it: 12 evenly spaced poses of the clip, the largest distance between any two positions of one hand in the world frame (root motion is already removed), the larger of the two hands. `tools/test/hand-travel.test.mjs` checks every manifest entry against a floor for its class. The floors come from the survey of the regenerated library, where each class has a clear gap:

| Class | Which clips | Floor | Lowest clip now |
| --- | --- | --- | --- |
| dance | category `dance` or "danc" in the description | 60 cm | 81 cm |
| walk | lesson walks | 25 cm | 32 cm (`walk_b`) |
| gesture | `lesson` clips that are not idle or walk | 15 cm | 16 cm (`emphasize_use_item`) |
| talk | category `talk_gesture`, `emphasize_talk*` | 15 cm | 16 cm |
| greeting | category `greeting` | 15 cm | 17 cm |

Clips that are a nod, a head turn, a bow or a held pose are listed by name with the reason in `STILL_ON_PURPOSE` in the test. A new clip under its floor fails the test until it is fixed or listed there with a reason, and a listed clip that now clears its floor fails too. The test also checks that the two looping dances end where they start. Idles are not measured on purpose.

## Authored gestures

The two looping dances (`mgv_002578` "arms moving in circular", `mgv_009404_p1` "uplifted arms then waves them") play the 1 s `Dance_Loop` of the Universal Animation Library for legs and bounce, repeated, with authored arms (`dance_circles`, `dance_wave` in `library-gestures.mjs`), hip isolation (`hips: { roll, yaw }` in a key tilts and turns the pelvis while legs and chest keep their orientation), and a step on the beat (`legs`). The arm keys are sampled at 30 fps (`dense`) because the author eases every segment between hand placed keys to a stop, which would make a circle pulse. Dance mocap was tried first: the two Bandai files `dance-short` and `dance-long` are choreography that does not repeat, and the best 1 s and 6 s windows have 30 cm between first and last pose, so a loop would have to blend away most of the motion. The CMU dance trials (subjects 5, 49, 60, 143 and others) were not tried and are an option for a third dance. Hand travel is 80 cm for both. `emphasize_talk*` are authored on the talking idle the same way (open hands that move 40 to 45 cm), so the head and body keep the mocap talking motion.

`tools/anim/gestures.mjs` lists keyframes of arm directions in the character frame (`out`, `up`, `fwd`), wrist roll, finger shape (`relaxed`, `flat`, `point`, `thumbs_up`), head angles and shoulder shrug. `tools/anim/author.mjs` solves them on top of a retargeted idle or walk, blending each arm in by a weight, so legs, spine and breathing stay motion-captured. `mirror: true` plays the right-hand keys on the left arm.

Finger curl uses local Z on this rig and wrist roll sign was set by looking at renders (`-80` puts the thumb up for the right hand).

## Face

`npm run face -w tools` writes three kinds of file to `web/public/anim/`:

- `face_pack_NN_*.glb`, 10 packs with the 127 clips of `.kiro/specs/teacher-animation/clip-library.json` (about 1 MB in all, limit 6 MB). Pack 0 is the core pack: two clips per teacher emotion, loaded first. The others hold one or two emotions each and are loaded in the background.
- `face_base.json`, one small file with `blink`, the five `brow_flash_*` clips and a hand tuned fallback set of the 12 emotions. The face works from this file before any pack arrives, and when a pack fails.
- `face_manifest.json`, one entry per library clip (`name`, `emotion`, `teacherEmotion`, `kind`, `phase`, `description`, `keywords`, `duration`, `apex`, `loop`, `pack`, `source`, `license`), the pack list with byte sizes, and the runtime parameters (blink, saccade, look-at map, lip sync channels). `expression` repeats `teacherEmotion` because the picker in `intents.ts` filters on it.

Every library clip is authored in code. Nothing is downloaded and no motion capture or video is used, including the four `emotional_speech` clips. The names come from the library file, which names the datasets its entries were modelled on, but the weights are ours. The manifest says so in `source` and `license`.

### Pack format

A pack is a glTF 2.0 binary: one node, one mesh with 52 empty morph targets named after the ARKit channels (`mesh.extras.targetNames`), and one animation per clip with a single `weights` channel, linear, 30 fps. Output weights are normalized uint16. Any glTF viewer opens a pack. `web/src/teacher/clips.ts` reads it without three.js and drops channels that stay at zero.

### How a clip is made

```
clip-library.json --library.mjs--> spec (phase, label, side, strength, nuance)
spec --recipes.mjs--> apex pose in action units --au.mjs--> ARKit weights
     --author.mjs--> envelope per phase, special motion, micro motion --> dense frames --glb.mjs--> pack
```

- `au.mjs` maps action units to blendshapes. A smile is `mouthSmile` plus cheek and lower lid, brow lower is `browDown` plus lid tension. Recipes are written as apparent strength, and a per unit gain stretches them to what this head mesh can do: its morph targets are shallow (`mouthFrown` at 1 hardly turns the lip corners down). `reconcile` removes combinations a face cannot make (pressed lips under an open jaw, wide eyes with the lids shut).
- `recipes.mjs` has one apex pose per library label (calm, smile, laugh, surprised, flirt, sad, crying, worry, shy, angry, skeptical, disgust, fear, terrified, confused, sleepy, bored, pain).
- `library.mjs` reads the phase from the name: `k1` onset, `k2` apex (loops), `k3` release, `full` arc, `_hold` short loop, `proc_*` single arcs, speech. It also reads strength from the RAVDESS number and the side from `left` and `mirrored`, and shades the pose by words in the description (suppressed, tender, mockery, tired, nervous, shock).
- `author.mjs` gives each clip its own numbers from a seeded generator keyed on the name: strength, asymmetry, timing, micro motion amplitude, per unit jitter. Brows lead, eyes follow, cheeks and mouth come last, so an onset looks staggered. Special motion exists for laugh pulses, sobbing, gagging, scream vibrato, yawn, wince spasms, tremor, the "ooh" realization and head scratching. Speech clips lay syllable mouth shapes over a laugh.
- `motion.mjs` has the envelopes and a noise made of whole cycles per clip, so looping clips have no seam.

Output is deterministic: two runs write identical bytes.

### Runtime (`web/src/teacher/`)

- `loadFaceLibrary(animUrl, fetchJson?, fetchBinary?)` loads the manifest, the base file and the core pack, then resolves. The other packs follow one at a time (`library.settled`), and `library.ensure(emotion)` loads the packs for one emotion first. `library.expressions` grows as packs arrive, so read it again at each pick. Base expressions drop out of it for an emotion once library clips for that emotion exist.
- `createExpressionLayer` plays loops as they are. A one-shot clip (onset, release, full arc) plays out and then eases into a resting pose, its end pose or 45 percent of its apex per channel, with a faint drift, until the next emotion.
- `composeFace` stacks expression, lip sync, eyes, blink and brow flash, then resolves conflicts: a blink closes `eyeWide`, an open jaw releases `mouthPress`, rounded lips narrow a smile, a brow flash lifts `browDown`, and the expression's eye direction is added to the gaze at 60 percent with opposite directions subtracted. Everything is clamped to 0..1 at the end.

### Looking at the result

`tools/face/sheet.mjs` renders close-ups of clips on the teacher head (`--labels`, `--emotions`, `--names`, `--at=0,0.5,apex`, `--nohair`). It uses `tools/face/viewer.html`, which loads the model once, and applies the weights the same way as `tools/screenshot.mjs --weights`.

## Runtime

`web/src/scene/teacher.ts` loads `body_manifest.json`, then `pack_core.glb` alone (the idle starts as soon as it is in), then `pack_lesson_gestures.glb` and `pack_lesson_walk.glb`. Every other pack is fetched the first time a clip in it is asked for, through `teacher.ensureClip(name)`. `teacher.library` lists every manifest entry, loaded or not.

`web/src/teacher/intents.ts` picks lesson gestures by intent among the clips marked `lesson`, preferring clips whose name or keywords fit the gesture, never the clip used last. Idle variants must also be `upright`, `armsDown` and loop.

`teacher.perform({ bodyQuery, hold })` (`controller.ts`, scoring in `perform.ts`): the query words are reduced to stems, each clip is scored by the words in its name, description and keywords (rare words count more, a clip with every word beats one with a single word), a category the words point to (sit, wave, bow, walk) gets a bonus, `good` fits beat `weak` ones, loops are preferred when `hold` is set. One of the clips within 5% of the best is played, not the one played last. The pack is loaded first if needed. Without `hold` the clip plays once and the teacher returns to idle, with `hold` it loops until the next `perform`, `gesture` or `walkTo` (`settle()` keeps it). It resolves with the clip name, or `null` if nothing matched or the pack failed to load. `faceQuery` is not handled here, the face layer owns it.

## Known limits

- Dance, walk and talk gestures were checked as 12 frame filmstrips from the front and from the side, not at 60 fps. The arm circles of `mgv_002578` run at one turn per second, which may look hurried next to the 1 s step.
- Authored gestures were checked by rendering stills (`npm run anim:sheet`), not by watching them move. Timing and easing are untuned.
- Foot contacts are not corrected, so a retargeted walk can slide slightly if the controller speed does not match `speed`.
- Hair bangs cover the brows on the teacher model, so brow expressions are subtle on screen. Sad, angry and confused lean on the eyelids and mouth because of that.
- The face clips were checked in stills and filmstrips, not played at 60 fps on a GPU. Angry and serious read as stern more than furious. The face clips cannot turn or tilt the head, so expressions that want it (head scratching, a shy look away) only show the eye and mouth part.
- Poses were not checked for hand-body intersections in every clip.
- The library clips were checked in stills (first, stroke and last frame, `npm run anim:sheet -- --triple`), not watched in motion. Pops at loop points, foot sliding and timing are unchecked.
- 59 library clips are `approx` and 15 are `weak` in `fit`, `tools/anim/library-map.mjs` has them. Clips that name a prop or a second person (bow and arrow, hostage, lucha libre throw) have the body motion of one person without the prop.
- Mocap clips are scaled by hip height only. Arm and leg proportions differ from the source person, so hands can miss a body part a prop or a chin was supposed to touch.
- `casual_daily_swimming` and a few other floor-level clips are posed at the height the source had, there is no water or floor to explain it.
