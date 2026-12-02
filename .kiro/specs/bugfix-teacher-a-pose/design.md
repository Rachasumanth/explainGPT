# Bugfix design

- Build a canonical T-pose for each skeleton: for every mapped bone, rotate it so the direction to its main child matches the canonical direction (arms along +/-X, spine and neck +Y, legs -Y, feet +Z), keeping the roll from the rest pose.
- Offsets become `inv(sourceCanonical) * targetCanonical` per bone. Retarget as before on top of those offsets.
- Remove the fixed 6 and 16 degree arm pulls once the canonical alignment is in.
- Test in `tools/test/anim.test.mjs`: retarget the source idle, sample frame 0, and assert the angle between each upper arm and world down is under 20 degrees and each hand is below the pelvis plus 0.15 m.
- Render a before/after still with `npm run anim:sheet -w tools` and check it by eye.
