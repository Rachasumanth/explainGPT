# Bugfix: teacher stays in an A-pose while idle and while explaining

Component: `tools/anim/retarget.mjs` and the clips in `web/public/anim/`. Spec context: teacher-animation TA-1, TA-6, TA-7.

## Current Behavior (Defect)
1. WHEN any retargeted idle clip plays THE SYSTEM shows the arms held out about 40 degrees from the body, the same as the model's rest pose, even though the mixer is running and bones update every frame.
2. WHEN a gesture plays THE SYSTEM moves the arms only relative to that A-pose, so every gesture starts and ends with the arms out.

Root cause (found by reading the code): `buildContext` computes each bone offset as `inv(sourceReference) * targetRest`, where the source reference is the first frame of the source pack's idle clip. So at the idle's first frame the output equals the teacher's rest pose by construction, which is the A-pose. The 6 and 16 degree arm corrections only partly hide it.

Evidence: in the running app bone quaternions change over time and all 56 tracks bind to the skeleton, yet screenshots show the rest pose.

## Expected Behavior (Correct)
1. WHEN an idle clip plays THE SYSTEM SHALL hold the upper arms within 20 degrees of hanging straight down, with hands beside the hips.
2. WHEN the offsets are computed THE SYSTEM SHALL align both skeletons in the same canonical pose first (T-pose built from bone direction vectors, parent to child, in the character frame) and derive offsets from that pair, not from any clip frame.
3. WHEN a gesture clip plays THE SYSTEM SHALL start and end it from the hanging-arm idle pose.

## Unchanged Behavior (Regression Prevention)
- THE SYSTEM SHALL CONTINUE TO bind tracks by teacher bone name.
- THE SYSTEM SHALL CONTINUE TO keep feet on the floor and the pelvis height scaled by hip height.
- THE SYSTEM SHALL CONTINUE TO mirror clips by reflecting across the YZ plane and swapping sides.
- THE SYSTEM SHALL CONTINUE TO produce clips that pass `body_manifest` schema validation.
