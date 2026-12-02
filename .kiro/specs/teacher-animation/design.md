# Teacher animation design

Runtime in `web/src/teacher/`. Offline pipeline in `tools/anim/`, `tools/face/`, `tools/retarget-anim.mjs`. Details and limits in `docs/animation-pipeline.md` and `docs/character-rig.md`.

## Offline

```
packs (CC0/CC-BY, downloaded by download-anim-packs.mjs)
   --retarget (bone-map.mjs, skeleton.mjs, world-space rotation transfer)-->
authored gestures (anim/gestures.mjs, anim/fingers.mjs)  ---+
   --> web/public/anim/body_*.glb + body_manifest.json (manifest-schema.mjs)
face/ generator --> face clips + face_manifest.json  (ARKit-style weights, our own keyframes)
```

`stroke.mjs` finds the gesture peak time for each clip. The manifest schema rejects clips with missing fields or an unknown intent.

## Runtime

- `intents.ts` maps lesson gestures to intents and picks a clip, avoiding the one picked last for the same gesture when another exists.
- `clips.ts` loads clips lazily and caches them. Tracks bind to the teacher by node name.
- `controller.ts` owns the `AnimationMixer`, the crossfade, the upper-body overlay mask and the stroke alignment.
- `face.ts` blends expression clips, blink, saccades and brow flashes, then clamps weights.
- `lipsync.ts` builds a viseme timeline from words and speech boundary events and smooths it.

## Decisions

- Intent-based selection keeps lessons independent of clip names, so clips can be replaced without changing prompts or schema.
- Face clips are authored procedurally, which keeps licensing simple and gives loopable micro-motion.
- Lip sync is text driven with boundary-event correction, because browser speech synthesis gives no audio samples to analyze.
- A missing blendshape is skipped instead of failing, so a head mesh swap degrades the face instead of breaking it (TA-13).

## Testing

`controller.test.ts`, `face.test.ts`, `intents.test.ts`, `lipsync.test.ts` in `web/src/teacher/`, and `tools/test/anim.test.mjs` and `face.test.mjs` for the pipeline.
